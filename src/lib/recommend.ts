/**
 * 推薦卡排序（純前端、決定性、零 token）。
 *
 * 只讀取 `data/hk/*.json` 的靜態內容，依使用者輸入的區域、旅遊模式、
 * 同行需要與預算排序；不呼叫任何 API 或 LLM，也不加入任何隨機性，
 * 讓同一組輸入永遠得到同一組推薦（方便測試與除錯）。
 */

import { accessibilityFriendliness } from './catalog'
import type { Attraction, AttractionCategory, Restaurant } from './catalog'
import type { PlannerRequest } from './planner'

export type Recommendation =
  | { kind: 'attraction'; data: Attraction; reason: string }
  | { kind: 'restaurant'; data: Restaurant; reason: string }

export interface RecommendationCatalogue {
  attractions: Attraction[]
  restaurants: Restaurant[]
}

interface ModeMatch {
  categories: AttractionCategory[]
  tags: string[]
}

/** 旅遊模式 id（見 `src/data/options.ts` 的 TRAVEL_MODES）對應的景點取向。 */
const MODE_MATCHES: Record<string, ModeMatch> = {
  sightseeing: {
    categories: ['打卡地標', '購物區', '市集'],
    tags: ['打卡', '夜景', '購物'],
  },
  slow: {
    categories: ['歷史文化', '市集', '宗教場所'],
    tags: ['咖啡', '文創', '懷舊'],
  },
  eco: {
    categories: ['自然生態', '其他'],
    tags: ['戶外', '公園', '海景'],
  },
  adventure: {
    categories: ['自然生態', '其他', '打卡地標'],
    tags: ['戶外', '海景'],
  },
  culture: {
    categories: ['宗教場所', '歷史文化', '博物館'],
    tags: ['歷史', '廟宇', '藝術'],
  },
}

const DEFAULT_MODE_MATCH: ModeMatch = { categories: [], tags: [] }

interface Scored<T> {
  data: T
  score: number
  reason: string
}

function areaMatchScore(itemArea: string, district: string, city: string): number {
  if (!city) return 0
  /* 區域是使用者最明確的意圖：同區項目的分數應高於任何跨區加分組合。 */
  if (itemArea === city) return 10
  if (itemArea.includes(city) || city.includes(itemArea)) return 8
  if (district === city) return 6
  return 0
}

function modeMatchScore(item: Attraction, match: ModeMatch): number {
  let score = 0
  if (match.categories.includes(item.category)) score += 2
  if (item.tags.some((tag) => match.tags.includes(tag))) score += 1
  return score
}

function sortScored<T extends { id: string; name_zh: string }>(items: Scored<T>[]): Scored<T>[] {
  return [...items].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    const byName = a.data.name_zh.localeCompare(b.data.name_zh, 'zh-HK')
    if (byName !== 0) return byName
    return a.data.id.localeCompare(b.data.id)
  })
}

/** 依輸入為單一景點評分，並保留最能解釋排序的一句話。 */
function scoreAttraction(
  item: Attraction,
  request: PlannerRequest,
  mode: ModeMatch,
): Scored<Attraction> {
  let score = 0
  const reasons: Array<{ weight: number; text: string }> = []

  const areaScore = areaMatchScore(item.area, item.district, request.city.trim())
  if (areaScore > 0) {
    score += areaScore
    reasons.push({ weight: areaScore, text: `位於你選擇的${item.area}` })
  }

  const matchScore = modeMatchScore(item, mode)
  if (matchScore > 0) {
    score += matchScore
    reasons.push({ weight: matchScore, text: '配合你的旅遊模式' })
  }

  if (request.needsSupport) {
    const friendliness = accessibilityFriendliness(item.accessibility)
    if (friendliness === true) {
      score += 2
      reasons.push({ weight: 2, text: '標示為長者或嬰兒車友善' })
    } else if (friendliness === false) {
      score -= 1
    }
  }

  reasons.sort((a, b) => b.weight - a.weight)
  return {
    data: item,
    score,
    reason: reasons[0]?.text ?? '全港精選景點',
  }
}

function scoreRestaurant(
  item: Restaurant,
  request: PlannerRequest,
  mode: ModeMatch,
): Scored<Restaurant> {
  let score = 0
  const reasons: Array<{ weight: number; text: string }> = []

  const areaScore = areaMatchScore(item.area, item.district, request.city.trim())
  if (areaScore > 0) {
    score += areaScore
    reasons.push({ weight: areaScore, text: `位於你選擇的${item.area}` })
  }

  /* 以模式標籤（如「打卡」「懷舊」）作餐廳的次要取向。 */
  const tagMatches = item.tags.filter((tag) => mode.tags.includes(tag)).length
  if (tagMatches > 0) {
    score += Math.min(tagMatches, 2)
    reasons.push({ weight: 2, text: '配合你的旅遊模式' })
  }

  if (request.needsSupport) {
    const friendliness = accessibilityFriendliness(item.accessibility)
    if (friendliness === true) {
      score += 2
      reasons.push({ weight: 2, text: '標示為長者或嬰兒車友善' })
    } else if (friendliness === false) {
      score -= 1
    }
  }

  if (request.budget > 0 && item.price_range_hkd.min <= request.budget) {
    score += 1
    reasons.push({ weight: 1, text: '在你每人每日預算範圍內' })
  }

  reasons.sort((a, b) => b.weight - a.weight)
  return {
    data: item,
    score,
    reason: reasons[0]?.text ?? '全港精選餐廳',
  }
}

/**
 * 判斷使用者輸入的城市／區域是否存在於資料中。
 * 用於在找不到對應區域時，如實提示「顯示全港精選」而不是假裝已按區域篩選。
 */
export function hasKnownArea(
  city: string,
  catalogue: RecommendationCatalogue,
): boolean {
  const target = city.trim()
  if (!target) return false
  return [...catalogue.attractions, ...catalogue.restaurants].some(
    (item) =>
      item.area === target ||
      item.area.includes(target) ||
      target.includes(item.area) ||
      item.district === target,
  )
}

/**
 * 交錯取出景點與餐廳，確保版面均衡；同一時間只回傳一個聯合型別陣列。
 * 資料量（18 + 18）遠高於上限，因此正常情況必定可回傳至少 3 張卡。
 */
export function recommendFor(
  request: PlannerRequest,
  catalogue: RecommendationCatalogue,
  limit = 6,
): Recommendation[] {
  const mode = MODE_MATCHES[request.travelModeId] ?? DEFAULT_MODE_MATCH

  const attractions = sortScored(
    catalogue.attractions.map((item) => scoreAttraction(item, request, mode)),
  )
  const restaurants = sortScored(
    catalogue.restaurants.map((item) => scoreRestaurant(item, request, mode)),
  )

  const recommendations: Recommendation[] = []
  let attractionIndex = 0
  let restaurantIndex = 0

  while (recommendations.length < limit) {
    const nextAttraction = attractions[attractionIndex]
    const nextRestaurant = restaurants[restaurantIndex]
    if (!nextAttraction && !nextRestaurant) break

    /* 先景點後餐廳交替；其中一邊用完就補另一邊。 */
    if (nextAttraction && (recommendations.length % 2 === 0 || !nextRestaurant)) {
      recommendations.push({
        kind: 'attraction',
        data: nextAttraction.data,
        reason: nextAttraction.reason,
      })
      attractionIndex += 1
    } else if (nextRestaurant) {
      recommendations.push({
        kind: 'restaurant',
        data: nextRestaurant.data,
        reason: nextRestaurant.reason,
      })
      restaurantIndex += 1
    }
  }

  return recommendations
}
