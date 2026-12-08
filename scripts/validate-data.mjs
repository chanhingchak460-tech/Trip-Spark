#!/usr/bin/env node
/**
 * 驗證 data/hk/*.json 是否符合凍結的靜態資料契約。
 *
 * 用法：
 *   node scripts/validate-data.mjs                # 離線結構檢查
 *   node scripts/validate-data.mjs --check-links  # 另加外部連結 HTTP 檢查
 *
 * 設計原則：零依賴、只讀取 repo 內檔案、不以 runtime API 取得任何資料。
 */

import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = path.join(ROOT, 'data', 'hk')

const CHECK_LINKS = process.argv.includes('--check-links')
const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

const HK_BBOX = { minLat: 22.15, maxLat: 22.58, minLng: 113.83, maxLng: 114.44 }

const CATEGORIES = [
  '歷史文化',
  '自然生態',
  '打卡地標',
  '博物館',
  '市集',
  '宗教場所',
  '親子場所',
  '購物區',
  '表演場地',
  '其他',
]
const PRICE_LEVELS = ['免費', '$', '$$', '$$$', '$$$$']
const MEAL_TYPES = ['早餐', '午餐', '下午茶', '晚餐', '宵夜']
const MAP_TYPES = ['pdf', 'image', 'interactive']

const METADATA_KEYS = [
  'schema_version',
  'region',
  'locale',
  'last_updated',
  'source_policy',
  'disclaimer',
]

const ACCESSIBILITY_KEYS = ['step_free', 'elderly_friendly', 'stroller_friendly', 'note']

const ATTRACTION_KEYS = [
  'id',
  'name_zh',
  'name_en',
  'category',
  'district',
  'area',
  'coordinates',
  'description_short',
  'tags',
  'recommended_duration_minutes',
  'price_level',
  'opening_hours_note',
  'accessibility',
  'official_url',
  'source_urls',
  'last_verified',
]

const RESTAURANT_KEYS = [
  'id',
  'name_zh',
  'name_en',
  'cuisine',
  'district',
  'area',
  'coordinates',
  'description_short',
  'price_range_hkd',
  'meal_types',
  'dietary_options',
  'tags',
  'opening_hours_note',
  'reservation_required',
  'accessibility',
  'official_url',
  'source_urls',
  'last_verified',
]

const OPERATOR_KEYS = [
  'operator_id',
  'operator_name_zh',
  'operator_name_en',
  'operator_type',
  'coverage_note',
  'maps',
]

const MAP_KEYS = [
  'map_id',
  'map_name_zh',
  'map_type',
  'map_url',
  'source_name',
  'includes',
  'notes',
]

const IMAGE_KEYS = ['src', 'width', 'height', 'alt', 'license_note']

const OPERATOR_IDS = ['mtr', 'hktramways', 'peak_tram', 'ngong_ping_360']

const errors = []
const warnings = []
const notes = []
const links = new Set()

function fail(message) {
  errors.push(message)
}

function warn(message) {
  warnings.push(message)
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isHttpUrl(value) {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function isIsoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function checkKeys(label, value, expectedKeys) {
  if (!isPlainObject(value)) {
    fail(`${label}：必須是物件`)
    return false
  }
  const actual = Object.keys(value).sort()
  const expected = [...expectedKeys].sort()
  const missing = expected.filter((key) => !actual.includes(key))
  const extra = actual.filter((key) => !expected.includes(key))
  if (missing.length > 0) fail(`${label}：缺少欄位 ${missing.join('、')}`)
  if (extra.length > 0) fail(`${label}：存在契約外欄位 ${extra.join('、')}`)
  return missing.length === 0 && extra.length === 0
}

function checkString(label, value, { allowEmpty = false } = {}) {
  if (typeof value !== 'string') {
    fail(`${label}：必須是字串`)
    return
  }
  if (!allowEmpty && value.trim() === '') fail(`${label}：不可為空字串`)
}

function checkStringArray(label, value, { allowEmpty = true } = {}) {
  if (!Array.isArray(value)) {
    fail(`${label}：必須是陣列`)
    return
  }
  if (!allowEmpty && value.length === 0) fail(`${label}：不可為空陣列`)
  value.forEach((item, index) => {
    if (typeof item !== 'string' || item.trim() === '') {
      fail(`${label}[${index}]：必須是非空字串`)
    }
  })
}

function checkUrl(label, value, { nullable = false } = {}) {
  if (nullable && value === null) return
  if (!isHttpUrl(value)) {
    fail(`${label}：必須是 http(s) URL${nullable ? ' 或 null' : ''}`)
    return
  }
  links.add(value)
}

function checkUrlArray(label, value) {
  if (!Array.isArray(value) || value.length === 0) {
    fail(`${label}：至少要有 1 個來源 URL`)
    return
  }
  value.forEach((url, index) => checkUrl(`${label}[${index}]`, url))
}

function checkCoordinates(label, value) {
  if (value === null) return
  if (!isPlainObject(value)) {
    fail(`${label}：必須是 {lat, lng} 或 null`)
    return
  }
  checkKeys(label, value, ['lat', 'lng'])
  const { lat, lng } = value
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    fail(`${label}：lat／lng 必須是數字`)
    return
  }
  if (lat < HK_BBOX.minLat || lat > HK_BBOX.maxLat) {
    fail(`${label}：lat ${lat} 不在香港範圍`)
  }
  if (lng < HK_BBOX.minLng || lng > HK_BBOX.maxLng) {
    fail(`${label}：lng ${lng} 不在香港範圍`)
  }
}

function checkAccessibility(label, value) {
  if (!checkKeys(label, value, ACCESSIBILITY_KEYS)) return
  for (const key of ['step_free', 'elderly_friendly', 'stroller_friendly']) {
    const flag = value[key]
    if (flag !== null && typeof flag !== 'boolean') {
      fail(`${label}.${key}：必須是 true／false／null`)
    }
  }
  checkString(`${label}.note`, value.note, { allowEmpty: true })
}

function checkMetadata(label, metadata) {
  if (!checkKeys(label, metadata, METADATA_KEYS)) return
  if (metadata.schema_version !== '1.0.0') fail(`${label}.schema_version：必須是 1.0.0`)
  if (!['HK', 'JP', 'TW'].includes(metadata.region)) fail(`${label}.region：必須是 HK、JP 或 TW`)
  if (metadata.locale !== 'zh-HK') fail(`${label}.locale：必須是 zh-HK`)
  if (!isIsoDate(metadata.last_updated)) fail(`${label}.last_updated：必須是 YYYY-MM-DD`)
  checkString(`${label}.source_policy`, metadata.source_policy)
  checkString(`${label}.disclaimer`, metadata.disclaimer)
}

function checkId(label, id, prefix) {
  checkString(`${label}.id`, id)
  if (typeof id !== 'string') return
  if (!new RegExp(`^${prefix}_hk_[a-z0-9_]+$`).test(id)) {
    fail(`${label}.id：格式必須是 ${prefix}_hk_{area_slug}_{slug}`)
  }
}

function checkIdUniqueness(label, items) {
  const seen = new Map()
  for (const item of items) {
    if (typeof item?.id !== 'string') continue
    if (seen.has(item.id)) {
      fail(`${label}：id 重複 ${item.id}（${seen.get(item.id)} 與 ${item.area}）`)
    } else {
      seen.set(item.id, item.area)
    }
  }
}

function checkAttraction(item, index) {
  const label = `attractions.items[${index}]`
  if (!isPlainObject(item)) {
    fail(`${label}：必須是物件`)
    return
  }
  const missingAttrKeys = ATTRACTION_KEYS.filter((key) => !(key in item))
  const extraAttrKeys = Object.keys(item).filter(
    (key) => !ATTRACTION_KEYS.includes(key) && !['coord_is_estimated', 'is_placeholder'].includes(key),
  )
  if (missingAttrKeys.length > 0) fail(`${label}：缺少欄位 ${missingAttrKeys.join('、')}`)
  if (extraAttrKeys.length > 0) fail(`${label}：存在契約外欄位 ${extraAttrKeys.join('、')}`)
  if (missingAttrKeys.length > 0 || extraAttrKeys.length > 0) return
  if (item.coord_is_estimated !== undefined && typeof item.coord_is_estimated !== 'boolean') {
    fail(`${label}.coord_is_estimated：必須是 true／false`)
  }
  checkId(label, item.id, 'attraction')
  checkString(`${label}.name_zh`, item.name_zh)
  checkString(`${label}.name_en`, item.name_en)
  if (!CATEGORIES.includes(item.category)) {
    fail(`${label}.category：不在固定枚舉（${CATEGORIES.join('／')}）`)
  }
  checkString(`${label}.district`, item.district)
  checkString(`${label}.area`, item.area)
  checkCoordinates(`${label}.coordinates`, item.coordinates)
  checkString(`${label}.description_short`, item.description_short)
  checkStringArray(`${label}.tags`, item.tags)
  if (
    typeof item.recommended_duration_minutes !== 'number' ||
    !Number.isFinite(item.recommended_duration_minutes) ||
    item.recommended_duration_minutes <= 0
  ) {
    fail(`${label}.recommended_duration_minutes：必須是正數`)
  }
  if (!PRICE_LEVELS.includes(item.price_level)) {
    fail(`${label}.price_level：必須是 ${PRICE_LEVELS.join('／')}`)
  }
  checkString(`${label}.opening_hours_note`, item.opening_hours_note)
  checkAccessibility(`${label}.accessibility`, item.accessibility)
  checkUrl(`${label}.official_url`, item.official_url, { nullable: true })
  checkUrlArray(`${label}.source_urls`, item.source_urls)
  if (!isIsoDate(item.last_verified)) fail(`${label}.last_verified：必須是 YYYY-MM-DD`)
}

function checkRestaurant(item, index) {
  const label = `restaurants.items[${index}]`
  if (!isPlainObject(item)) {
    fail(`${label}：必須是物件`)
    return
  }
  const missingRestKeys = RESTAURANT_KEYS.filter((key) => !(key in item))
  const extraRestKeys = Object.keys(item).filter(
    (key) => !RESTAURANT_KEYS.includes(key) && !['coord_is_estimated', 'is_placeholder', 'tabelog_score', 'is_chain', 'tabelog_url'].includes(key),
  )
  if (missingRestKeys.length > 0) fail(`${label}：缺少欄位 ${missingRestKeys.join('、')}`)
  if (extraRestKeys.length > 0) fail(`${label}：存在契約外欄位 ${extraRestKeys.join('、')}`)
  if (missingRestKeys.length > 0 || extraRestKeys.length > 0) return
  if (item.coord_is_estimated !== undefined && typeof item.coord_is_estimated !== 'boolean') {
    fail(`${label}.coord_is_estimated：必須是 true／false`)
  }
  checkId(label, item.id, 'restaurant')
  checkString(`${label}.name_zh`, item.name_zh)
  checkString(`${label}.name_en`, item.name_en)
  checkStringArray(`${label}.cuisine`, item.cuisine, { allowEmpty: false })
  checkString(`${label}.district`, item.district)
  checkString(`${label}.area`, item.area)
  checkCoordinates(`${label}.coordinates`, item.coordinates)
  checkString(`${label}.description_short`, item.description_short)

  if (!checkKeys(`${label}.price_range_hkd`, item.price_range_hkd, ['min', 'max'])) {
    // 繼續檢查其他欄位
  } else {
    const { min, max } = item.price_range_hkd
    const validMin = typeof min === 'number' && Number.isInteger(min) && min >= 0
    const validMax = typeof max === 'number' && Number.isInteger(max) && max >= 0
    if (!validMin) fail(`${label}.price_range_hkd.min：必須是 0 或正整數`)
    if (!validMax) fail(`${label}.price_range_hkd.max：必須是 0 或正整數`)
    if (validMin && validMax && min > max) {
      fail(`${label}.price_range_hkd：min 不可大於 max`)
    }
  }

  checkStringArray(`${label}.meal_types`, item.meal_types, { allowEmpty: false })
  for (const meal of item.meal_types ?? []) {
    if (!MEAL_TYPES.includes(meal)) {
      fail(`${label}.meal_types：${meal} 不在 ${MEAL_TYPES.join('／')}`)
    }
  }
  checkStringArray(`${label}.dietary_options`, item.dietary_options)
  checkStringArray(`${label}.tags`, item.tags)
  checkString(`${label}.opening_hours_note`, item.opening_hours_note)

  if (typeof item.reservation_required !== 'boolean' && item.reservation_required !== null) {
    fail(`${label}.reservation_required：必須是 true／false／null`)
  }
  checkAccessibility(`${label}.accessibility`, item.accessibility)
  checkUrl(`${label}.official_url`, item.official_url, { nullable: true })
  checkUrlArray(`${label}.source_urls`, item.source_urls)
  if (!isIsoDate(item.last_verified)) fail(`${label}.last_verified：必須是 YYYY-MM-DD`)
}

function checkRailMapUrl(label, value) {
  if (typeof value !== 'string') {
    fail(`${label}：必須是字串`)
    return
  }
  if (/^https?:\/\//.test(value)) {
    links.add(value)
    return
  }
  const relative = /^rail_maps\/[a-z0-9/_-]+\.(svg|png|jpe?g|webp)$/.test(value)
  if (!relative) {
    fail(`${label}：只接受 http(s) URL 或 rail_maps/ 下的 SVG／圖片`)
    return
  }
  if (!existsSync(path.join(ROOT, 'public', value))) {
    fail(`${label}：找不到檔案 public/${value}`)
  }
}

function checkRailMap(map, operatorLabel, index) {
  const label = `${operatorLabel}.maps[${index}]`
  if (!isPlainObject(map)) {
    fail(`${label}：必須是物件`)
    return
  }
  const optionalKeys = new Set(['source_url', 'image', 'original_filename'])
  const missing = MAP_KEYS.filter((key) => !(key in map))
  const extra = Object.keys(map).filter(
    (key) => !MAP_KEYS.includes(key) && !optionalKeys.has(key),
  )
  if (missing.length > 0) fail(`${label}：缺少欄位 ${missing.join('、')}`)
  if (extra.length > 0) fail(`${label}：存在契約外欄位 ${extra.join('、')}`)
  if (missing.length > 0 || extra.length > 0) return
  checkString(`${label}.map_id`, map.map_id)
  checkString(`${label}.map_name_zh`, map.map_name_zh)
  if (!['image', 'pdf'].includes(map.map_type)) {
    fail(`${label}.map_type：只接受 image 或 pdf（不保留資訊頁）`)
  }
  checkRailMapUrl(`${label}.map_url`, map.map_url)
  checkString(`${label}.source_name`, map.source_name)
  if (map.source_url !== undefined) checkUrl(`${label}.source_url`, map.source_url)
  if (map.original_filename !== undefined) {
    checkString(`${label}.original_filename`, map.original_filename)
  }
  checkStringArray(`${label}.includes`, map.includes, { allowEmpty: false })
  checkString(`${label}.notes`, map.notes, { allowEmpty: true })
  if (map.image !== undefined) {
    const imageLabel = `${label}.image`
    if (!checkKeys(imageLabel, map.image, IMAGE_KEYS)) return
    checkString(`${imageLabel}.alt`, map.image.alt)
    checkString(`${imageLabel}.license_note`, map.image.license_note)
    if (!/^rail\/[A-Za-z0-9._-]+$/.test(map.image.src ?? '')) {
      fail(`${imageLabel}.src：必須是 rail/ 下的檔名`)
    } else if (!existsSync(path.join(ROOT, 'public', map.image.src))) {
      fail(`${imageLabel}.src：找不到檔案 public/${map.image.src}`)
    }
    for (const key of ['width', 'height']) {
      if (!Number.isInteger(map.image[key]) || map.image[key] <= 0) {
        fail(`${imageLabel}.${key}：必須是正整數`)
      }
    }
    if (map.map_type !== 'image') {
      fail(`${label}：有 image 的 map_type 必須是 image`)
    }
  }
}

function countNulls(items, keyPath) {
  let count = 0
  for (const item of items) {
    let value = item
    for (const key of keyPath) {
      value = value?.[key]
    }
    if (value === null || value === undefined) count += 1
  }
  return count
}

function checkCoverage(attractions, restaurants, events) {
  const NEW_AREAS = new Set(['大嶼山', '西貢', '赤柱'])
  const attractionCounts = new Map()
  for (const item of attractions) {
    attractionCounts.set(item.area, (attractionCounts.get(item.area) ?? 0) + 1)
  }
  for (const [area, count] of attractionCounts) {
    const min = NEW_AREAS.has(area) ? 5 : 8
    if (count < min) fail(`attractions：${area} 只有 ${count} 個景點（要求至少 ${min} 個）`)
  }
  const restaurantCounts = new Map()
  for (const item of restaurants) {
    restaurantCounts.set(item.area, (restaurantCounts.get(item.area) ?? 0) + 1)
  }
  for (const [area, count] of restaurantCounts) {
    if (count < 8) fail(`restaurants：${area} 只有 ${count} 間餐廳（要求至少 8 間）`)
  }
  const breakfastCounts = new Map()
  for (const item of restaurants) {
    if (item.meal_types.includes('早餐')) {
      breakfastCounts.set(item.area, (breakfastCounts.get(item.area) ?? 0) + 1)
    }
  }
  for (const area of restaurantCounts.keys()) {
    const count = breakfastCounts.get(area) ?? 0
    if (count < 2) fail(`restaurants：${area} 只有 ${count} 間早餐店（要求至少 2 間）`)
  }
  const nightCount = attractions.filter(
    (item) =>
      item.tags.includes('夜景') ||
      item.tags.includes('夜市') ||
      item.category === '購物區',
  ).length
  if (nightCount < 10) fail(`attractions：夜遊景點只有 ${nightCount} 個（要求至少 10 個）`)
  if (events.length < 9) fail(`events：只有 ${events.length} 個節慶（要求至少 9 個）`)
  notes.push(
    `覆蓋率：景點 ${attractions.length}、餐廳 ${restaurants.length}、節慶 ${events.length}；` +
      `夜景／夜市／購物區景點 ${nightCount} 個`,
  )
}

async function loadJson(filename) {
  const filePath = path.join(DATA_DIR, filename)
  try {
    const text = await readFile(filePath, 'utf8')
    return JSON.parse(text)
  } catch (error) {
    fail(`${filename}：無法讀取或 JSON 語法錯誤（${error.message}）`)
    return null
  }
}

function checkAreas(attractions, restaurants) {
  const attractionAreas = new Map()
  for (const item of attractions) {
    attractionAreas.set(item.area, (attractionAreas.get(item.area) ?? 0) + 1)
  }
  const restaurantAreas = new Map()
  for (const item of restaurants) {
    restaurantAreas.set(item.area, (restaurantAreas.get(item.area) ?? 0) + 1)
  }

  if (attractionAreas.size < 6) {
    fail(`attractions：至少需覆蓋 6 個旅遊區，現有 ${attractionAreas.size} 個`)
  }
  for (const [area, count] of attractionAreas) {
    if (count < 3) fail(`attractions：${area} 只有 ${count} 個景點（每個旅遊區至少 3 個）`)
  }
  for (const [area, count] of restaurantAreas) {
    if (count < 3) warn(`restaurants：${area} 只有 ${count} 間餐廳（建議至少 3 間，可如實註明）`)
  }
  if (restaurants.length < 18) {
    fail(`restaurants：至少需 18 間餐廳，現有 ${restaurants.length} 間`)
  }

  notes.push(
    `觀光點旅遊區：${[...attractionAreas.entries()]
      .map(([area, count]) => `${area}(${count})`)
      .join('、')}`,
  )
  notes.push(
    `餐廳旅遊區：${[...restaurantAreas.entries()]
      .map(([area, count]) => `${area}(${count})`)
      .join('、')}`,
  )
  return { attractionAreas, restaurantAreas }
}

async function statusWithCurl(url) {
  const { stdout } = await execFileAsync(
    'curl',
    [
      '-sS',
      '-o',
      '/dev/null',
      '-m',
      '20',
      '-L',
      '-A',
      BROWSER_UA,
      '-w',
      '%{http_code}',
      url,
    ],
    { timeout: 30000, maxBuffer: 1024 * 1024 },
  )
  return Number(stdout.trim())
}

async function statusWithFetch(url) {
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    headers: {
      'user-agent': BROWSER_UA,
      accept: 'text/html,application/xhtml+xml,application/pdf,image/*,*/*;q=0.8',
      'accept-language': 'zh-HK,zh;q=0.9,en;q=0.8',
    },
    signal: AbortSignal.timeout(15000),
  })
  return response.status
}

/**
 * 以 curl 模擬瀏覽器檢查（部分網站會以 TLS fingerprint 或精簡 UA 擋 undici），
 * 系統沒有 curl 時才退回 fetch。回傳 0 代表連線失敗。
 */
async function checkStatus(url) {
  try {
    return await statusWithCurl(url)
  } catch (error) {
    if (error.code !== 'ENOENT') return 0
    try {
      return await statusWithFetch(url)
    } catch {
      return 0
    }
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function checkLinks() {
  const urls = [...links]
  notes.push(`連結檢查：共 ${urls.length} 個 URL（--check-links，序列檢查避免被限流）`)
  const failures = []

  for (const url of urls) {
    let code = await checkStatus(url)
    if (code === 0 || code === 403 || code === 429) {
      await sleep(2000)
      code = await checkStatus(url)
    }
    if (code < 200 || code >= 400) {
      failures.push(`${code === 0 ? 'ERR' : code} ${url}`)
    }
    await sleep(150)
  }

  failures.forEach((failure) => fail(`連結無法公開存取：${failure}`))
}

function checkHttpsUrl(label, value) {
  if (typeof value !== 'string' || !/^https:\/\/[^\s]+$/.test(value)) {
    fail(`${label}：必須是 https:// 公開網址`)
    return false
  }
  return true
}

const JAPAN_REGION_IDS = ['okinawa', 'osaka', 'tokyo', 'fukuoka', 'nagoya', 'hokkaido']

function checkJapanRail(japanFile) {
  if (!isPlainObject(japanFile)) {
    fail('japan.rail_operators：必須是物件')
    return
  }
  if (!checkKeys('japan.rail_operators', japanFile, ['metadata', 'regions'])) return
  checkMetadata('japan.metadata', japanFile.metadata)

  if (!Array.isArray(japanFile.regions) || japanFile.regions.length === 0) {
    fail('japan.regions：必須是非空陣列')
    return
  }
  const regionIds = japanFile.regions.map((region) => region?.region_id)
  for (const id of JAPAN_REGION_IDS) {
    if (!regionIds.includes(id)) fail(`japan.regions：缺少地區 ${id}`)
  }
  for (const id of regionIds) {
    if (!JAPAN_REGION_IDS.includes(id)) fail(`japan.regions：不支援的地區 ${id}`)
  }
  if (regionIds.length !== 6) fail(`japan.regions：必須恰好 6 個地區，現有 ${regionIds.length} 個`)

  let operatorCount = 0
  let mapCount = 0
  let comprehensiveCount = 0

  for (const region of japanFile.regions) {
    const label = `japan.regions[${region?.region_id ?? '?'}]`
    if (!isPlainObject(region)) {
      fail(`${label}：必須是物件`)
      continue
    }
    const baseKeys = ['region_id', 'region_name_zh', 'nearby_areas', 'operators']
    const missing = baseKeys.filter((key) => !(key in region))
    const extra = Object.keys(region).filter((key) => !baseKeys.includes(key))
    if (missing.length > 0) fail(`${label}：缺少欄位 ${missing.join('、')}`)
    if (extra.length > 0) fail(`${label}：存在契約外欄位 ${extra.join('、')}`)
    if (missing.length > 0 || extra.length > 0) continue

    checkString(`${label}.region_id`, region.region_id)
    checkString(`${label}.region_name_zh`, region.region_name_zh)
    checkStringArray(`${label}.nearby_areas`, region.nearby_areas)

    if (region.comprehensive_map !== undefined) {
      comprehensiveCount += 1
      const cmLabel = `${label}.comprehensive_map`
      if (!checkKeys(cmLabel, region.comprehensive_map, [
        'map_url', 'map_type', 'source_name', 'notes',
      ])) continue
      checkHttpsUrl(`${cmLabel}.map_url`, region.comprehensive_map.map_url)
      if (!MAP_TYPES.includes(region.comprehensive_map.map_type)) {
        fail(`${cmLabel}.map_type：不合法`)
      }
      checkString(`${cmLabel}.source_name`, region.comprehensive_map.source_name)
      checkString(`${cmLabel}.notes`, region.comprehensive_map.notes, { allowEmpty: true })
    }

    if (!Array.isArray(region.operators)) {
      fail(`${label}.operators：必須是陣列（可為空）`)
      continue
    }
    if (region.operators.length === 0) {
      // 允許刪除 JR 後只剩空陣列；地區本身必須保留
      continue
    }
    for (const operator of region.operators) {
      operatorCount += 1
      const opLabel = `${label}.operators[${operator?.operator_id ?? '?'}]`
      if (!checkKeys(opLabel, operator, OPERATOR_KEYS)) continue
      checkString(`${opLabel}.operator_id`, operator.operator_id)
      checkString(`${opLabel}.operator_name_zh`, operator.operator_name_zh)
      checkString(`${opLabel}.operator_name_en`, operator.operator_name_en)
      checkString(`${opLabel}.operator_type`, operator.operator_type)
      checkString(`${opLabel}.coverage_note`, operator.coverage_note)
      if (!Array.isArray(operator.maps) || operator.maps.length === 0) {
        fail(`${opLabel}.maps：必須是非空陣列`)
        continue
      }
      for (const map of operator.maps) {
        mapCount += 1
        const mapLabel = `${opLabel}.maps[${map?.map_id ?? '?'}]`
        if (!checkKeys(mapLabel, map, [
          'map_id', 'map_name_zh', 'map_type', 'map_url',
          'source_name', 'includes', 'notes',
        ])) continue
        if (!['image', 'pdf'].includes(map.map_type)) {
          fail(`${mapLabel}.map_type：只接受 image 或 pdf`)
        }
        checkRailMapUrl(`${mapLabel}.map_url`, map.map_url)
        checkString(`${mapLabel}.map_name_zh`, map.map_name_zh)
        checkStringArray(`${mapLabel}.includes`, map.includes)
        checkString(`${mapLabel}.notes`, map.notes, { allowEmpty: true })
      }
    }
  }

  const tokyo = japanFile.regions.find((region) => region.region_id === 'tokyo')
  if (tokyo && !tokyo.operators.some((op) => op.operator_name_zh.includes('小田急電鐵（神奈川縣）'))) {
    fail('japan.tokyo：缺少「小田急電鐵（神奈川縣）」營運商')
  }
  const osaka = japanFile.regions.find((region) => region.region_id === 'osaka')
  if (osaka && !osaka.operators.some((op) => op.operator_name_zh.includes('近畿日本鐵道（奈良縣'))) {
    fail('japan.osaka：缺少「近畿日本鐵道（奈良縣／京都府）」營運商')
  }

  notes.push(
    `日本路線圖：${japanFile.regions.length} 個地區、${operatorCount} 個營運商、` +
      `${mapCount} 張營運商路線圖、${comprehensiveCount} 張綜合圖`,
  )
}

function checkTaiwanRail(taiwanFile) {
  if (!isPlainObject(taiwanFile)) {
    fail('taiwan.rail_operators：必須是物件')
    return
  }
  if (!checkKeys('taiwan.rail_operators', taiwanFile, ['metadata', 'country'])) return
  checkMetadata('taiwan.metadata', taiwanFile.metadata)
  const country = taiwanFile.country
  if (!checkKeys('taiwan.country', country, [
    'country_id', 'country_name_zh', 'country_name_en', 'regions',
  ])) return
  checkString('taiwan.country.country_id', country.country_id)
  checkString('taiwan.country.country_name_zh', country.country_name_zh)
  checkString('taiwan.country.country_name_en', country.country_name_en)
  if (!Array.isArray(country.regions) || country.regions.length !== 3) {
    fail('taiwan.country.regions：必須恰好 3 個地區')
    return
  }
  const expected = ['taipei', 'taichung', 'kaohsiung']
  for (const id of expected) {
    const region = country.regions.find((item) => item.region_id === id)
    if (!region) {
      fail(`taiwan.regions：缺少地區 ${id}`)
      continue
    }
    const label = `taiwan.regions[${id}]`
    if (!checkKeys(label, region, [
      'region_id', 'region_name_zh', 'operators', 'empty_message',
    ])) continue
    checkString(`${label}.region_name_zh`, region.region_name_zh)
    checkString(`${label}.empty_message`, region.empty_message)
    if (!Array.isArray(region.operators)) {
      fail(`${label}.operators：必須是陣列`)
    } else if (region.operators.length > 0) {
      warn(`${label}.operators：現階段應為空陣列`)
    }
  }
  notes.push('台灣路線圖：3 個地區（台北、台中、高雄），operators 為空、顯示準備中提示')
}

async function main() {
  const attractionsFile = await loadJson('attractions.json')
  const restaurantsFile = await loadJson('restaurants.json')
  const railFile = await loadJson('rail_operators.json')
  const eventsFile = await loadJson('events.json')
  const transitFile = await loadJson('transit_rules.json')
  let japanFile = null
  try {
    japanFile = JSON.parse(
      await readFile(path.join(ROOT, 'data', 'japan', 'rail_operators.json'), 'utf8'),
    )
  } catch (error) {
    fail(`japan/rail_operators.json：無法讀取（${error.message}）`)
  }
  let taiwanFile = null
  try {
    taiwanFile = JSON.parse(
      await readFile(path.join(ROOT, 'data', 'taiwan', 'rail_operators.json'), 'utf8'),
    )
  } catch (error) {
    fail(`taiwan/rail_operators.json：無法讀取（${error.message}）`)
  }

  if (!attractionsFile || !restaurantsFile || !railFile || !eventsFile || !transitFile) {
    report()
    return
  }

  checkMetadata('attractions.metadata', attractionsFile.metadata)
  checkMetadata('restaurants.metadata', restaurantsFile.metadata)
  checkMetadata('rail_operators.metadata', railFile.metadata)
  checkMetadata('events.metadata', eventsFile.metadata)
  checkMetadata('transit_rules.metadata', transitFile.metadata)

  if (!checkKeys('attractions', attractionsFile, ['metadata', 'items'])) {
    // 繼續
  }
  if (!checkKeys('restaurants', restaurantsFile, ['metadata', 'items'])) {
    // 繼續
  }
  if (!checkKeys('rail_operators', railFile, ['metadata', 'operators'])) {
    // 繼續
  }
  if (!checkKeys('events', eventsFile, ['metadata', 'events'])) {
    // 繼續
  }
  if (!checkKeys('transit_rules', transitFile, ['metadata', 'rules'])) {
    // 繼續
  }

  const attractions = Array.isArray(attractionsFile.items) ? attractionsFile.items : []
  const restaurants = Array.isArray(restaurantsFile.items) ? restaurantsFile.items : []
  const operators = Array.isArray(railFile.operators) ? railFile.operators : []

  if (!Array.isArray(attractionsFile.items)) fail('attractions.items：必須是陣列')
  if (!Array.isArray(restaurantsFile.items)) fail('restaurants.items：必須是陣列')
  if (!Array.isArray(railFile.operators)) fail('rail_operators.operators：必須是陣列')

  attractions.forEach(checkAttraction)
  restaurants.forEach(checkRestaurant)
  checkIdUniqueness('attractions', attractions)
  checkIdUniqueness('restaurants', restaurants)

  if (operators.length !== 4) {
    fail(`rail_operators：必須恰好 4 個營運商，現有 ${operators.length} 個`)
  }
  const operatorIds = operators.map((operator) => operator?.operator_id)
  for (const id of OPERATOR_IDS) {
    if (!operatorIds.includes(id)) fail(`rail_operators：缺少營運商 ${id}`)
  }
  for (const id of operatorIds) {
    if (!OPERATOR_IDS.includes(id)) {
      fail(`rail_operators：不支援的營運商 ${id}（只限 ${OPERATOR_IDS.join('／')}）`)
    }
  }
  if (new Set(operatorIds).size !== operatorIds.length) {
    fail('rail_operators：operator_id 重複')
  }

  operators.forEach((operator, index) => {
    const label = `rail_operators.operators[${index}]`
    if (!checkKeys(label, operator, OPERATOR_KEYS)) return
    checkString(`${label}.operator_id`, operator.operator_id)
    checkString(`${label}.operator_name_zh`, operator.operator_name_zh)
    checkString(`${label}.operator_name_en`, operator.operator_name_en)
    checkString(`${label}.operator_type`, operator.operator_type)
    checkString(`${label}.coverage_note`, operator.coverage_note)
    if (!Array.isArray(operator.maps) || operator.maps.length === 0) {
      fail(`${label}.maps：每個營運商至少要有 1 張路線圖`)
      return
    }
    operator.maps.forEach((map, mapIndex) => checkRailMap(map, label, mapIndex))
  })

  const areaSet = new Set(attractions.map((item) => item.area).filter(Boolean))
  const events = Array.isArray(eventsFile.events) ? eventsFile.events : []
  const transitRules = Array.isArray(transitFile.rules) ? transitFile.rules : []
  const EVENT_KEYS = [
    'event_id', 'name_zh', 'months', 'period_note', 'description',
    'area', 'start_time', 'duration_minutes', 'source_name', 'source_url',
  ]
  const RULE_KEYS = [
    'from_area', 'to_area', 'mode', 'duration_minutes', 'distance_m', 'route_summary',
  ]
  const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

  if (!Array.isArray(eventsFile.events)) fail('events.events：必須是陣列')
  if (!Array.isArray(transitFile.rules)) fail('transit_rules.rules：必須是陣列')

  events.forEach((event, index) => {
    const label = `events.events[${index}]`
    if (!checkKeys(label, event, EVENT_KEYS)) return
    checkString(`${label}.event_id`, event.event_id)
    checkString(`${label}.name_zh`, event.name_zh)
    checkString(`${label}.period_note`, event.period_note)
    checkString(`${label}.description`, event.description)
    checkString(`${label}.source_name`, event.source_name)
    checkUrl(`${label}.source_url`, event.source_url)
    if (event.area !== '全港' && !areaSet.has(event.area)) fail(`${label}.area：不支援的區域 ${event.area}`)
    if (!Array.isArray(event.months) || event.months.length === 0) {
      fail(`${label}.months：必須是非空陣列`)
    } else if (!event.months.every((m) => Number.isInteger(m) && m >= 1 && m <= 12)) {
      fail(`${label}.months：只接受 1–12 的整數`)
    }
    if (!TIME_PATTERN.test(event.start_time ?? '')) fail(`${label}.start_time：格式必須是 HH:MM`)
    if (!Number.isInteger(event.duration_minutes) || event.duration_minutes <= 0) {
      fail(`${label}.duration_minutes：必須是正整數`)
    }
  })

  transitRules.forEach((rule, index) => {
    const label = `transit_rules.rules[${index}]`
    if (!checkKeys(label, rule, RULE_KEYS)) return
    checkString(`${label}.mode`, rule.mode)
    checkString(`${label}.route_summary`, rule.route_summary)
    if (!areaSet.has(rule.from_area)) fail(`${label}.from_area：不支援的區域 ${rule.from_area}`)
    if (!areaSet.has(rule.to_area)) fail(`${label}.to_area：不支援的區域 ${rule.to_area}`)
    if (!Number.isInteger(rule.duration_minutes) || rule.duration_minutes <= 0 || rule.duration_minutes > 240) {
      fail(`${label}.duration_minutes：必須是 1–240 的整數`)
    }
    if (!Number.isInteger(rule.distance_m) || rule.distance_m <= 0 || rule.distance_m > 50000) {
      fail(`${label}.distance_m：必須是 1–50000 的整數`)
    }
  })

  const { attractionAreas } = checkAreas(attractions, restaurants)
  checkCoverage(attractions, restaurants, events)
  if (japanFile) checkJapanRail(japanFile)
  if (taiwanFile) checkTaiwanRail(taiwanFile)

  notes.push(
    `觀光點：${attractions.length} 項（${attractionAreas.size} 個旅遊區）；` +
      `餐廳：${restaurants.length} 項；營運商：${operators.length} 個，` +
      `maps 共 ${operators.reduce((total, operator) => total + (operator.maps?.length ?? 0), 0)} 張；` +
      `節慶 ${events.length} 個；交通規則 ${transitRules.length} 條`,
  )
  notes.push(
    `null 統計：coordinates ${countNulls(attractions, ['coordinates']) + countNulls(restaurants, ['coordinates'])}、` +
      `step_free ${countNulls(attractions, ['accessibility', 'step_free']) + countNulls(restaurants, ['accessibility', 'step_free'])}、` +
      `official_url ${countNulls(attractions, ['official_url']) + countNulls(restaurants, ['official_url'])}`,
  )

  if (CHECK_LINKS) {
    await checkLinks()
  }

  report()
}

function report() {
  if (warnings.length > 0) {
    console.log('\n⚠️  警告：')
    warnings.forEach((warning) => console.log(`   - ${warning}`))
  }
  if (notes.length > 0) {
    console.log('\nℹ️  統計：')
    notes.forEach((note) => console.log(`   - ${note}`))
  }
  if (errors.length > 0) {
    console.error(`\n❌ 驗證失敗：${errors.length} 個問題`)
    errors.forEach((error) => console.error(`   - ${error}`))
    process.exitCode = 1
    return
  }
  console.log('\n✅ 資料驗證通過：data/hk/*.json 符合契約。')
}

main().catch((error) => {
  console.error('❌ 驗證腳本異常：', error)
  process.exitCode = 1
})
