/**
 * 靜態行程生成引擎（純前端、決定性、零 token）。
 *
 * 只讀取傳入的本地資料：景點、餐廳、節慶活動與交通規則。
 * 不 fetch、不呼叫 API／LLM，也不使用隨機數；同一組輸入永遠得到同一份行程。
 */

import type { Attraction, HkEvent, MealType, Restaurant, TransitRule } from './catalog'
import type { PlannerRequest } from './planner'

/* -------------------------------------------------------------------------- */
/* 型別                                                                        */
/* -------------------------------------------------------------------------- */

export type ItineraryEventType = 'attraction' | 'restaurant' | 'transit' | 'festival'

export interface ItineraryEvent {
  event_id: string
  type: ItineraryEventType
  start_time: string
  end_time: string
  ref_id: string | null
  name_zh: string | null
  note: string
  from_ref_id: string | null
  to_ref_id: string | null
  mode: string | null
  duration_minutes: number | null
  distance_m: number | null
  route_summary: string | null
  is_estimated: boolean
  is_theme_park: boolean
}

export interface ItineraryDay {
  day_index: number
  date: string
  day_label: string
  day_type: string
  stop_count: number
  first_arrival_time: string
  day_notes: string[]
  events: ItineraryEvent[]
}

export interface ItineraryInputSummary {
  country: string
  city: string
  start_date: string
  end_date: string
  pax: number
  has_child_elderly_or_mobility_need: boolean
  budget_per_person_per_day_hkd: number
  travel_mode: string
}

export interface Itinerary {
  trip_id: string
  format: 'timeline_event_stream'
  region: string
  input_summary: ItineraryInputSummary
  notice?: string
  days: ItineraryDay[]
}

export interface ItineraryCatalogue {
  attractions: Attraction[]
  restaurants: Restaurant[]
}

export interface ItineraryData {
  events: HkEvent[]
  transitRules: TransitRule[]
}

/* -------------------------------------------------------------------------- */
/* 常數                                                                        */
/* -------------------------------------------------------------------------- */

const DAY_START = 9 * 60
const BREAKFAST_MINUTES = 45
const LUNCH_MINUTES = 60
const DINNER_MINUTES = 75
const NIGHT_START = 19 * 60 + 30
const DAY_END = 21 * 60
const WALK_LIMIT_M = 1500

const HARBOUR_WEST = new Set(['中環', '銅鑼灣'])
const HARBOUR_EAST = new Set(['尖沙咀', '旺角', '油麻地', '深水埗'])
const OUTLYING = new Set(['大嶼山', '西貢', '赤柱'])

interface ModeProfile {
  tags: string[]
  minDuration: number
  maxDuration: number
  dayAttractions: number
  avoidCategories: string[]
  note?: string
}

const MODE_PROFILES: Record<string, ModeProfile> = {
  sightseeing: {
    tags: ['打卡遊', '打卡', '夜景', '購物'],
    minDuration: 45,
    maxDuration: 90,
    dayAttractions: 3,
    avoidCategories: [],
  },
  slow: {
    tags: ['慢旅行', '咖啡', '公園', '文創', '老字號'],
    minDuration: 120,
    maxDuration: 180,
    dayAttractions: 2,
    avoidCategories: [],
    note: '慢旅行：下午預留咖啡／休息時間。',
  },
  eco: {
    tags: ['生態旅遊', '公園', '戶外', '海景', '沙灘'],
    minDuration: 90,
    maxDuration: 120,
    dayAttractions: 2,
    avoidCategories: ['購物區'],
  },
  adventure: {
    tags: ['冒險旅遊', '行山', '戶外', '海島', '地質'],
    minDuration: 120,
    maxDuration: 150,
    dayAttractions: 2,
    avoidCategories: ['購物區'],
  },
  culture: {
    tags: ['文化與宗教旅遊', '廟宇', '歷史', '博物館', '藝術'],
    minDuration: 90,
    maxDuration: 120,
    dayAttractions: 2,
    avoidCategories: ['購物區'],
  },
}

function modeProfile(modeId: string): ModeProfile {
  return MODE_PROFILES[modeId] ?? MODE_PROFILES.sightseeing
}

export function toMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number)
  return h * 60 + m
}

export function formatTime(minutes: number): string {
  const clamped = Math.max(0, Math.round(minutes))
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const date = new Date(y, m - 1, d + days)
  const yy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

export function daysBetween(startISO: string, endISO: string): number {
  const toUTC = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.floor((toUTC(endISO) - toUTC(startISO)) / 86400000) + 1
}

export function monthsInRange(startISO: string, endISO: string): number[] {
  const total = daysBetween(startISO, endISO)
  const months = new Set<number>()
  for (let i = 0; i < total; i += 1) {
    const [y, m, d] = addDays(startISO, i).split('-').map(Number)
    months.add(new Date(y, m - 1, d).getMonth() + 1)
  }
  return [...months].sort((a, b) => a - b)
}

function haversineMeters(
  a: { lat: number; lng: number } | null,
  b: { lat: number; lng: number } | null,
): number | null {
  if (!a || !b) return null
  const R = 6371000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(h)))
}

function accessibilitySummary(accessibility: Attraction['accessibility']): string {
  const parts: string[] = []
  if (accessibility.step_free === true) parts.push('無梯級')
  if (accessibility.step_free === false) parts.push('有梯級')
  if (accessibility.elderly_friendly === true) parts.push('長者友善')
  if (accessibility.elderly_friendly === false) parts.push('長者較不便')
  if (accessibility.stroller_friendly === true) parts.push('嬰兒車可行')
  if (accessibility.stroller_friendly === false) parts.push('嬰兒車較難')
  return parts.length > 0 ? parts.join('、') : '未確認無障礙資訊'
}

function accessibilityScore(item: Attraction | Restaurant): number {
  const a = item.accessibility
  let score = 0
  if (a.elderly_friendly === true) score += 2
  if (a.step_free === true) score += 2
  if (a.stroller_friendly === true) score += 1
  if (a.elderly_friendly === false) score -= 2
  if (a.step_free === false) score -= 2
  return score
}

function modeScore(tags: string[], modeId: string): number {
  const wanted = modeProfile(modeId).tags
  const hits = tags.filter((tag) => wanted.includes(tag)).length
  return Math.min(hits, 2) * 10
}

const HK_AREA_SET = new Set([
  '中環', '尖沙咀', '旺角', '銅鑼灣', '深水埗', '油麻地', '大嶼山', '西貢', '赤柱',
])

function byNameThenId<T extends { id: string; name_zh: string }>(a: T, b: T): number {
  const byName = a.name_zh.localeCompare(b.name_zh, 'zh-HK')
  return byName !== 0 ? byName : a.id.localeCompare(b.id)
}

/* -------------------------------------------------------------------------- */
/* 選點                                                                        */
/* -------------------------------------------------------------------------- */

interface PickOptions {
  area: string
  needsSupport: boolean
  modeId: string
  dayRefs: Set<string>
  counts: Map<string, number>
}

function pickAttraction(
  pool: Attraction[],
  options: PickOptions,
  slot: 'day' | 'night',
): { item: Attraction; reused: boolean } | null {
  let available = pool.filter((item) => !options.dayRefs.has(item.id))
  if (available.length === 0) return null

  if (slot === 'night') {
    if (options.area) {
      const areaPool = available.filter((item) => item.area === options.area)
      if (areaPool.length > 0) available = areaPool
    }
    const nightOnly = available.filter((item) =>
      item.tags.some((tag) => tag === '夜景' || tag === '夜市'),
    )
    if (nightOnly.length > 0) available = nightOnly
  }

  const countOf = (id: string) => options.counts.get(id) ?? 0
  const score = (item: Attraction) => {
    let value = 0
    if (options.area && item.area === options.area) value += 100
    value += modeScore(item.tags, options.modeId)
    if (modeProfile(options.modeId).avoidCategories.includes(item.category)) value -= 25
    if (options.needsSupport) value += accessibilityScore(item)
    if (slot === 'night') {
      value += item.tags.some((tag) => tag === '夜景' || tag === '夜市') ? 5 : 0
    }
    return value
  }

  const chosen = [...available].sort((a, b) => {
    const byCount = countOf(a.id) - countOf(b.id)
    if (byCount !== 0) return byCount
    const byScore = score(b) - score(a)
    return byScore !== 0 ? byScore : byNameThenId(a, b)
  })[0]

  return { item: chosen, reused: countOf(chosen.id) > 0 }
}

function pickRestaurant(
  pool: Restaurant[],
  mealType: MealType,
  options: PickOptions,
): { item: Restaurant; reused: boolean } | null {
  const available = pool.filter(
    (item) => !options.dayRefs.has(item.id) && item.meal_types.includes(mealType),
  )
  if (available.length === 0) return null

  const countOf = (id: string) => options.counts.get(id) ?? 0
  const score = (item: Restaurant) => {
    let value = 0
    if (options.area && item.area === options.area) value += 100
    if (options.needsSupport) value += accessibilityScore(item)
    if (options.modeId) value += modeScore(item.tags, options.modeId)
    return value
  }

  const chosen = [...available].sort((a, b) => {
    const byCount = countOf(a.id) - countOf(b.id)
    if (byCount !== 0) return byCount
    const byScore = score(b) - score(a)
    return byScore !== 0 ? byScore : byNameThenId(a, b)
  })[0]

  return { item: chosen, reused: countOf(chosen.id) > 0 }
}

/* -------------------------------------------------------------------------- */
/* 節慶與交通                                                                  */
/* -------------------------------------------------------------------------- */

const SEASON_PRIORITY: Record<string, number> = { '11,12': 0, '1,2': 1, '9,10': 2 }

function seasonRank(event: HkEvent): number {
  const key = [...event.months].sort((a, b) => a - b).join(',')
  return SEASON_PRIORITY[key] ?? 99
}

export function matchEvent(months: number[], events: HkEvent[]): HkEvent | null {
  const hits = events.filter((event) => event.months.some((m) => months.includes(m)))
  if (hits.length === 0) return null
  return [...hits].sort(
    (a, b) => seasonRank(a) - seasonRank(b) || a.event_id.localeCompare(b.event_id),
  )[0]
}

interface TransitPlan {
  mode: string
  durationMinutes: number
  distanceM: number
  routeSummary: string
  isEstimated: boolean
}

export function planTransit(
  fromArea: string,
  toArea: string,
  from: Attraction | Restaurant,
  to: Attraction | Restaurant,
  rules: TransitRule[],
  modeId = '',
  countryCode = 'HK',
): TransitPlan {
  if (
    modeId === 'eco' &&
    fromArea !== toArea &&
    (OUTLYING.has(fromArea) || OUTLYING.has(toArea))
  ) {
    return {
      mode: '巴士／專線小巴',
      durationMinutes: 50,
      distanceM: 18000,
      routeSummary: `乘搭巴士或專線小巴前往${toArea}（需較長車程）。`,
      isEstimated: true,
    }
  }

  const rule = rules.find((item) => item.from_area === fromArea && item.to_area === toArea)
  if (rule) {
    return {
      mode: rule.mode,
      durationMinutes: rule.duration_minutes,
      distanceM: rule.distance_m,
      routeSummary: rule.route_summary,
      isEstimated: false,
    }
  }

  if (fromArea === toArea) {
    const distance =
      haversineMeters(from.coordinates, to.coordinates) ??
      900
    if (distance < WALK_LIMIT_M) {
      return {
        mode: '步行',
        durationMinutes: distance < 600 ? 10 : 15,
        distanceM: distance,
        routeSummary: '步行前往，沿途可欣賞街景。',
        isEstimated: true,
      }
    }
    return {
      mode: '巴士或的士',
      durationMinutes: 15,
      distanceM: distance,
      routeSummary: '建議乘搭的士或巴士前往。',
      isEstimated: true,
    }
  }

  if (OUTLYING.has(fromArea) || OUTLYING.has(toArea)) {
    return {
      mode: '港鐵 + 巴士',
      durationMinutes: 70,
      distanceM: 20000,
      routeSummary: `乘搭港鐵及巴士前往${toArea}（需較長交通時間）。`,
      isEstimated: true,
    }
  }

  const crossesHarbour =
    (HARBOUR_WEST.has(fromArea) && HARBOUR_EAST.has(toArea)) ||
    (HARBOUR_EAST.has(fromArea) && HARBOUR_WEST.has(toArea))

  if (crossesHarbour) {
    return {
      mode: '港鐵或天星小輪',
      durationMinutes: 25,
      distanceM: 5000,
      routeSummary: `乘搭港鐵或天星小輪前往${toArea}。`,
      isEstimated: true,
    }
  }

  return {
    mode: countryCode === 'HK' ? '港鐵' : '地鐵',
    durationMinutes: 25,
    distanceM: 5000,
    routeSummary:
      countryCode === 'HK'
        ? `乘搭港鐵前往${toArea}。`
        : `乘搭當地鐵路或巴士前往${toArea}。`,
    isEstimated: true,
  }
}

/* -------------------------------------------------------------------------- */
/* 生成                                                                        */
/* -------------------------------------------------------------------------- */

function clampDuration(minutes: number, min: number, max: number): number {
  return Math.min(Math.max(minutes, min), max)
}

function durationFor(minutes: number, modeId: string): number {
  const profile = modeProfile(modeId)
  return clampDuration(minutes, profile.minDuration, profile.maxDuration)
}

/** 超過 1 天才顯示分日 Tab；供 UI 與測試共用。 */
export function shouldShowDayTabs(days: ItineraryDay[]): boolean {
  return days.length > 1
}

function stopNote(
  item: Attraction | Restaurant,
  kind: 'attraction' | 'restaurant',
  duration: number,
  reused: boolean,
): string {
  const parts: string[] = [`建議停留 ${duration} 分鐘`]
  if (kind === 'restaurant') {
    const restaurant = item as Restaurant
    parts.push(
      `人均 HKD ${restaurant.price_range_hkd.min}–${restaurant.price_range_hkd.max}`,
    )
    if (restaurant.reservation_required) parts.push('建議提前訂位')
  }
  parts.push(accessibilitySummary(item.accessibility))
  if (reused) {
    parts.push(
      kind === 'attraction'
        ? '由於行程天數較多，此景點為再次安排'
        : '由於行程天數較多，此餐廳為再次安排',
    )
  }
  return `${parts.join('；')}。`
}

export function generateItinerary(
  request: PlannerRequest,
  catalogue: ItineraryCatalogue,
  data: ItineraryData,
): Itinerary {
  const totalDays = Math.max(daysBetween(request.startDate, request.endDate), 1)
  const months = monthsInRange(
    request.startDate,
    addDays(request.startDate, totalDays - 1),
  )
  const knownArea = catalogue.attractions.some((item) => item.area === request.city.trim())
  const preferredArea = knownArea ? request.city.trim() : ''
  const profile = modeProfile(request.travelModeId)
  const isHkArea = !preferredArea || HK_AREA_SET.has(preferredArea)
  const festival = isHkArea ? matchEvent(months, data.events) : null
  const countryCode = request.countryCode || 'HK'

  const attractionCounts = new Map<string, number>()
  const restaurantCounts = new Map<string, number>()
  const bump = (counts: Map<string, number>, id: string) => {
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  const days: ItineraryDay[] = []
  const dayNotes: string[] = []

  if (request.city.trim() && !knownArea) {
    dayNotes.push(
      `資料庫暫無「${request.city.trim()}」的景點，以下為${request.countryName}靜態行程。`,
    )
  }
  if (festival) {
    dayNotes.push(`行程日期命中節慶：${festival.name_zh}（${festival.period_note}）。`)
  }

  for (let dayIndex = 1; dayIndex <= totalDays; dayIndex += 1) {
    const date = addDays(request.startDate, dayIndex - 1)
    const dayRefs = new Set<string>()
    const events: ItineraryEvent[] = []
    let eventSeq = 0
    const nextEventId = () => {
      eventSeq += 1
      return `d${dayIndex}_e${eventSeq}`
    }
    const localNotes: string[] = []
    if (profile.note) localNotes.push(profile.note)

    const attractionOptions = {
      area: preferredArea,
      needsSupport: request.needsSupport,
      modeId: request.travelModeId,
      dayRefs,
      counts: attractionCounts,
    }

    const breakfast = pickRestaurant(catalogue.restaurants, '早餐', {
      ...attractionOptions,
      area: preferredArea,
      counts: restaurantCounts,
    })
    if (breakfast) {
      dayRefs.add(breakfast.item.id)
      bump(restaurantCounts, breakfast.item.id)
    }

    const attraction1 = pickAttraction(
      catalogue.attractions,
      { ...attractionOptions },
      'day',
    )
    if (attraction1) {
      dayRefs.add(attraction1.item.id)
      bump(attractionCounts, attraction1.item.id)
    }

    const attraction1Area = attraction1?.item.area ?? preferredArea
    const lunch = pickRestaurant(catalogue.restaurants, '午餐', {
      ...attractionOptions,
      area: attraction1Area,
      counts: restaurantCounts,
    })
    if (lunch) {
      dayRefs.add(lunch.item.id)
      bump(restaurantCounts, lunch.item.id)
    }

    const attraction2 = pickAttraction(
      catalogue.attractions,
      { ...attractionOptions, area: attraction1Area },
      'day',
    )
    if (attraction2) {
      dayRefs.add(attraction2.item.id)
      bump(attractionCounts, attraction2.item.id)
    }

    const attraction2Area = attraction2?.item.area ?? attraction1Area

    let attraction3: { item: Attraction; reused: boolean } | null = null
    if (profile.dayAttractions >= 3) {
      attraction3 = pickAttraction(
        catalogue.attractions,
        { ...attractionOptions, area: attraction2Area },
        'day',
      )
      if (attraction3) {
        dayRefs.add(attraction3.item.id)
        bump(attractionCounts, attraction3.item.id)
      }
    }

    const dinnerArea = attraction3?.item.area ?? attraction2Area
    const dinner = pickRestaurant(catalogue.restaurants, '晚餐', {
      ...attractionOptions,
      area: dinnerArea,
      counts: restaurantCounts,
    })
    if (dinner) {
      dayRefs.add(dinner.item.id)
      bump(restaurantCounts, dinner.item.id)
    }

    let night: { item: Attraction; reused: boolean } | null = null
    if (!festival) {
      night = pickAttraction(
        catalogue.attractions,
        { ...attractionOptions, area: dinner?.item.area ?? dinnerArea },
        'night',
      )
      if (night) {
        dayRefs.add(night.item.id)
        bump(attractionCounts, night.item.id)
      }
    }

    if (!breakfast || !attraction1 || !lunch || !attraction2 || !dinner) {
      localNotes.push('資料不足，當日只能安排部分行程。')
    }

    const pushStop = (
      type: ItineraryEventType,
      start: number,
      duration: number,
      refId: string | null,
      name: string,
      note: string,
    ) => {
      if (refId) dayRefs.add(refId)
      events.push({
        event_id: nextEventId(),
        type,
        start_time: formatTime(start),
        end_time: formatTime(start + duration),
        ref_id: refId,
        name_zh: name,
        note,
        from_ref_id: null,
        to_ref_id: null,
        mode: null,
        duration_minutes: null,
        distance_m: null,
        route_summary: null,
        is_estimated: false,
        is_theme_park: false,
      })
    }

    const pushTransit = (from: string, to: string, start: number, plan: TransitPlan) => {
      events.push({
        event_id: nextEventId(),
        type: 'transit',
        start_time: formatTime(start),
        end_time: formatTime(start + plan.durationMinutes),
        ref_id: null,
        name_zh: null,
        note: '',
        from_ref_id: from,
        to_ref_id: to,
        mode: plan.mode,
        duration_minutes: plan.durationMinutes,
        distance_m: plan.distanceM,
        route_summary: plan.routeSummary,
        is_estimated: plan.isEstimated,
        is_theme_park: false,
      })
    }

    /* 早餐 09:00 */
    let cursor = DAY_START
    if (breakfast) {
      const duration = BREAKFAST_MINUTES
      pushStop(
        'restaurant',
        cursor,
        duration,
        breakfast.item.id,
        breakfast.item.name_zh,
        stopNote(breakfast.item, 'restaurant', duration, breakfast.reused),
      )
      cursor += duration
    }

    /* 景點一（最早 10:00） */
    if (attraction1) {
      const plan = planTransit(
        breakfast?.item.area ?? preferredArea,
        attraction1.item.area,
        breakfast?.item ?? attraction1.item,
        attraction1.item,
        data.transitRules,
        request.travelModeId,
        request.countryCode,
      )
      pushTransit(
        breakfast?.item.id ?? '',
        attraction1.item.id,
        cursor,
        plan,
        )
      cursor += plan.durationMinutes
      const start = Math.max(cursor, 10 * 60)
      const duration = durationFor(attraction1.item.recommended_duration_minutes, request.travelModeId)
      pushStop(
        'attraction',
        start,
        duration,
        attraction1.item.id,
        attraction1.item.name_zh,
        stopNote(attraction1.item, 'attraction', duration, attraction1.reused),
      )
      cursor = start + duration
    }

    /* 午餐（最早 12:00） */
    if (lunch) {
      const plan = planTransit(
        attraction1?.item.area ?? preferredArea,
        lunch.item.area,
        attraction1?.item ?? lunch.item,
        lunch.item,
        data.transitRules,
        request.travelModeId,
        request.countryCode,
      )
      pushTransit(
        attraction1?.item.id ?? '',
        lunch.item.id,
        cursor,
        plan,
        )
      cursor += plan.durationMinutes
      const start = Math.max(cursor, 12 * 60)
      pushStop(
        'restaurant',
        start,
        LUNCH_MINUTES,
        lunch.item.id,
        lunch.item.name_zh,
        stopNote(lunch.item, 'restaurant', LUNCH_MINUTES, lunch.reused),
      )
      cursor = start + LUNCH_MINUTES
    }

    /* 景點二（最早 13:30） */
    if (attraction2) {
      const plan = planTransit(
        lunch?.item.area ?? attraction1Area,
        attraction2.item.area,
        lunch?.item ?? attraction2.item,
        attraction2.item,
        data.transitRules,
        request.travelModeId,
        request.countryCode,
      )
      pushTransit(
        lunch?.item.id ?? '',
        attraction2.item.id,
        cursor,
        plan,
        )
      cursor += plan.durationMinutes
      const start = Math.max(cursor, 13 * 60 + 30)
      const duration = durationFor(attraction2.item.recommended_duration_minutes, request.travelModeId)
      pushStop(
        'attraction',
        start,
        duration,
        attraction2.item.id,
        attraction2.item.name_zh,
        stopNote(attraction2.item, 'attraction', duration, attraction2.reused),
      )
      cursor = start + duration
    }

    /* 景點三（打卡遊：最多 3 個白天景點） */
    if (attraction3) {
      const plan = planTransit(
        attraction2?.item.area ?? attraction1Area,
        attraction3.item.area,
        attraction2?.item ?? attraction3.item,
        attraction3.item,
        data.transitRules,
        request.travelModeId,
        request.countryCode,
      )
      pushTransit(
        attraction2?.item.id ?? '',
        attraction3.item.id,
        cursor,
        plan,
      )
      cursor += plan.durationMinutes
      const start = Math.max(cursor, 15 * 60)
      const duration = durationFor(
        attraction3.item.recommended_duration_minutes,
        request.travelModeId,
      )
      pushStop(
        'attraction',
        start,
        duration,
        attraction3.item.id,
        attraction3.item.name_zh,
        stopNote(attraction3.item, 'attraction', duration, attraction3.reused),
      )
      cursor = start + duration
    }

    /* 晚餐 18:00；若景點二／三超時則順延 */
    if (dinner) {
      const plan = planTransit(
        attraction3?.item.area ?? attraction2?.item.area ?? attraction1Area,
        dinner.item.area,
        attraction3?.item ?? attraction2?.item ?? dinner.item,
        dinner.item,
        data.transitRules,
        request.travelModeId,
        request.countryCode,
      )
      const dinnerStart = Math.max(18 * 60, cursor + plan.durationMinutes)
      const transitStart = dinnerStart - plan.durationMinutes
      if (transitStart > cursor) {
        localNotes.push(
          `${formatTime(cursor)}–${formatTime(transitStart)} 自由時間／休息。`,
        )
      }
      pushTransit(
        attraction2?.item.id ?? '',
        dinner.item.id,
        Math.max(transitStart, cursor),
        plan,
      )
      pushStop(
        'restaurant',
        dinnerStart,
        DINNER_MINUTES,
        dinner.item.id,
        dinner.item.name_zh,
        stopNote(dinner.item, 'restaurant', DINNER_MINUTES, dinner.reused),
      )
      cursor = dinnerStart + DINNER_MINUTES
    }

    /* 夜遊／節慶：固定 21:00 結束 */
    if (festival) {
      const anchor =
        dinner?.item ?? attraction2?.item ?? lunch?.item ?? attraction1?.item
      if (anchor) {
        const festivalArea = festival.area === '全港' ? anchor.area : festival.area
        const plan = planTransit(
          anchor.area,
          festivalArea,
          anchor,
          anchor,
          data.transitRules,
          request.travelModeId,
          request.countryCode,
        )
        const transitStart = Math.max(cursor, NIGHT_START - plan.durationMinutes)
        pushTransit(dinner?.item.id ?? '', '', transitStart, plan)
        const start = Math.min(
          Math.max(transitStart + plan.durationMinutes, NIGHT_START),
          DAY_END - 30,
        )
        pushStop(
          'festival',
          start,
          DAY_END - start,
          null,
          festival.name_zh,
          festival.area === '全港'
            ? `配合節慶，今晚推薦參與 ${festival.name_zh}（${festival.period_note}）；活動全港多處舉行，請查閱官方場地。`
            : `配合節慶，今晚推薦參與 ${festival.name_zh}（${festival.period_note}）。`,
        )
      }
    } else if (night) {
      const plan = planTransit(
        dinner?.item.area ?? attraction2Area,
        night.item.area,
        dinner?.item ?? night.item,
        night.item,
        data.transitRules,
        request.travelModeId,
        request.countryCode,
      )
      pushTransit(dinner?.item.id ?? '', night.item.id, cursor, plan)
      const start = Math.min(
        Math.max(cursor + plan.durationMinutes, NIGHT_START),
        DAY_END - 30,
      )
      const duration = DAY_END - start
      pushStop(
        'attraction',
        start,
        duration,
        night.item.id,
        night.item.name_zh,
        stopNote(night.item, 'attraction', duration, night.reused),
      )
    }

    days.push({
      day_index: dayIndex,
      date,
      day_label: `第 ${dayIndex} 天`,
      day_type: 'standard',
      stop_count: events.filter((event) => event.type !== 'transit').length,
      first_arrival_time: events[0]?.start_time ?? '09:00',
      day_notes: localNotes,
      events,
    })
  }

  return {
    trip_id: `${countryCode.toLowerCase()}_${request.startDate.replace(/-/g, '')}_${totalDays}d`,
    format: 'timeline_event_stream',
    region: countryCode,
    notice:
      totalDays > 10
        ? '由於行程天數較長，部分景點與餐廳會在不同天重複出現，建議適度安排自由活動時間。'
        : undefined,
    input_summary: {
      country: request.countryName,
      city: request.city.trim() || '全香港',
      start_date: request.startDate,
      end_date: request.endDate,
      pax: request.travelers,
      has_child_elderly_or_mobility_need: request.needsSupport,
      budget_per_person_per_day_hkd: request.budget,
      travel_mode: request.travelModeLabel,
    },
    days: days.map((day, index) =>
      index === 0
        ? { ...day, day_notes: [...dayNotes, ...day.day_notes] }
        : day,
    ),
  }
}
