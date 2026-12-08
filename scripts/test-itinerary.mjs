#!/usr/bin/env node
/**
 * 行程引擎靜態測試（零依賴、零 API）。
 *
 * 以 Node 24 的 TypeScript type-stripping 直接載入 `src/lib/itinerary.ts`，
 * 並讀取 data/hk 的 JSON，驗證防重複、節日匹配、交通與時間骨架。
 *
 * 用法：node scripts/test-itinerary.mjs
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateItinerary, shouldShowDayTabs } from '../src/lib/itinerary.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(ROOT, relativePath), 'utf8'))
}

const hkAttractions = readJson('data/hk/attractions.json').items
const hkRestaurants = readJson('data/hk/restaurants.json').items
const jpPlaces = readJson('data/japan/places.json')
const twPlaces = readJson('data/taiwan/places.json')
const attractions = [...hkAttractions, ...jpPlaces.attractions, ...twPlaces.attractions]
const restaurants = [...hkRestaurants, ...jpPlaces.restaurants, ...twPlaces.restaurants]
const events = readJson('data/hk/events.json').events
const transitRules = readJson('data/hk/transit_rules.json').rules

const attractionIds = new Set(attractions.map((item) => item.id))
const restaurantIds = new Set(restaurants.map((item) => item.id))

const baseRequest = {
  countryCode: 'HK',
  countryName: '香港',
  city: '尖沙咀',
  startDate: '2026-12-01',
  endDate: '2026-12-03',
  travelers: 2,
  needsSupport: true,
  budget: 800,
  travelModeId: 'sightseeing',
  travelModeLabel: '觀光遊（打卡遊）',
}

function checkRequest(request, label) {
  const itinerary = generateItinerary(
    request,
    { attractions, restaurants },
    { events, transitRules },
  )

  const allRefs = []
  const daysWithTabs = shouldShowDayTabs(itinerary.days)

  itinerary.days.forEach((day) => {
    assert.equal(day.events[0].start_time, '09:00', `${label} 第 ${day.day_index} 天未由 09:00 開始`)
    assert.equal(
      day.events[day.events.length - 1].end_time,
      '21:00',
      `${label} 第 ${day.day_index} 天未於 21:00 結束`,
    )
    assert.ok(day.stop_count >= 5 && day.stop_count <= 7, `${label} 停留點數不是 5–7`)

    const refsToday = day.events
      .filter((event) => event.ref_id)
      .map((event) => event.ref_id)
    assert.equal(
      new Set(refsToday).size,
      refsToday.length,
      `${label} 第 ${day.day_index} 天出現同一 ref_id`,
    )
    allRefs.push(...refsToday)
  })

  allRefs.forEach((ref) => {
    assert.ok(
      attractionIds.has(ref) || restaurantIds.has(ref),
      `${label} 出現資料庫不存在的 ref_id：${ref}`,
    )
  })

  return { itinerary, allRefs, daysWithTabs }
}

/* 測試 1：3 天、尖沙咀、有長者、聖誕檔期 */
const threeDay = checkRequest(baseRequest, '三天')

assert.equal(threeDay.itinerary.days.length, 3, '三天行程天數不正確')
assert.equal(threeDay.daysWithTabs, true, '多天行程應顯示分日 Tab')

const attractionRefs = threeDay.allRefs.filter((ref) => attractionIds.has(ref))
assert.equal(
  new Set(attractionRefs).size,
  attractionRefs.length,
  '景點跨日重複（應為唯一）',
)

threeDay.itinerary.days.forEach((day) => {
  const night = day.events[day.events.length - 1]
  assert.equal(night.type, 'festival', `第 ${day.day_index} 天夜間不是節慶活動`)
  assert.equal(night.name_zh, '尖東聖誕燈飾', '聖誕活動名稱不正確')
  assert.ok(night.note.includes('配合節慶'), '節慶 note 缺少「配合節慶」')
})

const transitModes = threeDay.itinerary.days.flatMap((day) =>
  day.events.filter((event) => event.type === 'transit').map((event) => event.mode),
)
assert.ok(
  transitModes.some((mode) => mode && (mode.includes('港鐵') || mode.includes('渡輪'))),
  `交通方式未包含港鐵或渡輪：${[...new Set(transitModes)].join('／')}`,
)
assert.ok(
  transitModes.some((mode) => mode && mode !== '步行'),
  '三天行程不應只有步行',
)

/* 測試 2：1 天行程，分日 Tab 應隱藏 */
const oneDay = checkRequest(
  { ...baseRequest, startDate: '2026-12-02', endDate: '2026-12-02' },
  '一天',
)
assert.equal(oneDay.itinerary.days.length, 1, '一天行程天數不正確')
assert.equal(oneDay.daysWithTabs, false, '一天行程應隱藏分日 Tab')

/* 測試 3：7 天行程，餐廳不應重複 */
const sevenDay = checkRequest(
  { ...baseRequest, startDate: '2026-12-01', endDate: '2026-12-07' },
  '七天',
)
const sevenRefs = sevenDay.allRefs
const sevenRepeats = sevenRefs.length - new Set(sevenRefs).size
assert.equal(sevenRepeats, 0, `七天行程仍有 ${sevenRepeats} 次重複`)

/* 測試 4：15 天行程，不截斷且使用次數平均 */
const fifteenDay = checkRequest(
  { ...baseRequest, startDate: '2026-12-01', endDate: '2026-12-15' },
  '十五天',
)
assert.equal(fifteenDay.itinerary.days.length, 15, '15 天行程被截斷')
assert.ok(fifteenDay.itinerary.notice, '15 天行程缺少長天數提示')
assert.ok(
  fifteenDay.itinerary.notice.includes('由於行程天數較長'),
  '長天數提示文字不正確',
)

const usage = new Map()
for (const ref of fifteenDay.allRefs) usage.set(ref, (usage.get(ref) ?? 0) + 1)
const useValues = [...usage.values()]
const maxUse = Math.max(...useValues)
const minUse = Math.min(...useValues)
assert.ok(maxUse - minUse <= 1, `使用次數不均：max=${maxUse} min=${minUse}`)

/* 測試 5：大嶼山行程交通應為長途公共交通 */
const lantau = checkRequest(
  { ...baseRequest, city: '大嶼山', startDate: '2026-12-01', endDate: '2026-12-03' },
  '大嶼山',
)
const lantauTransit = lantau.itinerary.days.flatMap((day) =>
  day.events.filter((event) => event.type === 'transit'),
)
assert.ok(
  lantauTransit.some(
    (event) =>
      (event.mode && (event.mode.includes('巴士') || event.mode.includes('東涌綫'))) &&
      event.route_summary &&
      event.route_summary.includes('需較長交通時間'),
  ),
  '大嶼山行程未生成長途公共交通',
)

/* 測試 3：7-8 月應命中夏日活動 */
const summer = checkRequest(
  { ...baseRequest, startDate: '2026-07-10', endDate: '2026-07-11' },
  '暑假',
)
const summerNight = summer.itinerary.days[0].events.at(-1)
assert.equal(summerNight.type, 'festival', '7 月夜遊應命中夏日活動')
assert.ok(
  ['夏日嘉年華', '香港書展'].includes(summerNight.name_zh),
  `7 月節慶不正確：${summerNight.name_zh}`,
)

console.log('✅ 行程引擎測試通過')
console.log(`   三天行程：${threeDay.itinerary.days.length} 天，交通方式：${[...new Set(transitModes)].join('、')}`)
console.log(`   景點使用：${new Set(attractionRefs).size} 個（跨日無重複）`)
console.log(`   節慶：${threeDay.itinerary.days.map((day) => day.events.at(-1).name_zh).join('、')}`)
console.log(`   一天行程：Tab 顯示 = ${oneDay.daysWithTabs}`)
console.log(`   暑假夜遊：${summerNight.name_zh}（${summerNight.type}）`)

/* 模式測試 */
function minutes(ev) {
  const [sh, sm] = ev.start_time.split(':').map(Number)
  const [eh, em] = ev.end_time.split(':').map(Number)
  return eh * 60 + em - (sh * 60 + sm)
}

const tokyo = generateItinerary(
  {
    ...baseRequest,
    city: '東京',
    travelModeId: 'sightseeing',
    travelModeLabel: '觀光遊（打卡遊）',
  },
  { attractions, restaurants },
  { events, transitRules },
)
const tokyoDay = tokyo.days[0]
const tokyoAttractions = tokyoDay.events.filter((e) => e.type === 'attraction' && e.ref_id)
assert.ok(
  tokyoAttractions.some((e) => ['attraction_jp_tokyo_skytree', 'attraction_jp_tokyo_sensoji'].includes(e.ref_id)),
  '東京打卡遊未包含晴空塔或淺草寺',
)
assert.ok(
  tokyoAttractions.filter((e) => e.start_time < '17:00').length >= 3,
  '打卡遊白天景點少於 3 個',
)
assert.ok(
  tokyoAttractions.every((e) => minutes(e) <= 90),
  '打卡遊停留時間超過 90 分鐘',
)

const eco = generateItinerary(
  { ...baseRequest, city: '西貢', travelModeId: 'eco', travelModeLabel: '生態旅遊' },
  { attractions, restaurants },
  { events, transitRules },
)
const ecoEvents = eco.days[0].events
const ecoAttractions = ecoEvents.filter((e) => e.type === 'attraction' && e.ref_id)
assert.ok(
  ecoAttractions.some((e) => ['attraction_hk_sai_kung_sai_kung_promenade', 'attraction_hk_lantau_tai_o_stilt_houses'].includes(e.ref_id) || e.name_zh.includes('西貢')),
  '生態旅遊未包含西貢／自然景點',
)
assert.ok(
  !ecoAttractions.some((e) => e.name_zh.includes('商場') || e.name_zh.includes('廣場')),
  '生態旅遊仍排入大型商場',
)
assert.ok(
  ecoEvents.some((e) => e.type === 'transit' && e.route_summary?.includes('需較長車程')),
  '生態旅遊未顯示較長車程交通',
)

const slow = generateItinerary(
  { ...baseRequest, city: '中環', travelModeId: 'slow', travelModeLabel: '慢旅行' },
  { attractions, restaurants },
  { events, transitRules },
)
const slowAttractions = slow.days[0].events.filter((e) => e.type === 'attraction' && e.ref_id)
assert.ok(
  slowAttractions.every((e) => minutes(e) >= 120),
  '慢旅行景點停留少於 120 分鐘',
)
assert.ok(
  slow.days[0].day_notes.some((note) => note.includes('咖啡')),
  '慢旅行缺少咖啡休息提示',
)
const japan = generateItinerary(
  {
    ...baseRequest,
    countryCode: 'JP',
    countryName: '日本',
    city: '東京',
    travelModeId: 'sightseeing',
    travelModeLabel: '觀光遊（打卡遊）',
  },
  { attractions, restaurants },
  { events, transitRules },
)
assert.strictEqual(japan.region, 'JP')
assert.ok(japan.trip_id.startsWith('jp_'))
assert.ok(japan.days[0].events.some((e) => e.name_zh === '東京晴空塔'))

const taiwan = generateItinerary(
  {
    ...baseRequest,
    countryCode: 'TW',
    countryName: '台灣',
    city: '台北',
    travelModeId: 'culture',
    travelModeLabel: '文化與宗教旅遊',
  },
  { attractions, restaurants },
  { events, transitRules },
)
assert.strictEqual(taiwan.region, 'TW')
assert.ok(taiwan.trip_id.startsWith('tw_'))
assert.ok(taiwan.days[0].events.some((e) => e.ref_id === 'attraction_tw_taipei_palace' || e.ref_id === 'attraction_tw_taipei_101'))

const regionCities = [
  ['JP', '日本', '大阪'],
  ['JP', '日本', '福岡'],
  ['JP', '日本', '名古屋'],
  ['JP', '日本', '北海道'],
  ['JP', '日本', '沖繩'],
  ['TW', '台灣', '台中'],
  ['TW', '台灣', '高雄'],
]
for (const [code, countryName, city] of regionCities) {
  const trip = generateItinerary(
    {
      ...baseRequest,
      countryCode: code,
      countryName,
      city,
      travelModeId: 'sightseeing',
      travelModeLabel: '觀光遊（打卡遊）',
    },
    { attractions, restaurants },
    { events, transitRules },
  )
  const day = trip.days[0]
  assert.strictEqual(trip.region, code, `${city} region 不正確`)
  assert.ok(!day.day_notes.some((note) => note.includes('全港')), `${city} 出現全港提示`)
  const local = day.events.filter((e) => e.type === 'attraction' && e.ref_id)
  assert.ok(local.length > 0, `${city} 沒有景點`)
  assert.ok(local.every((e) => e.name_zh && !e.name_zh.includes('中環')), `${city} 混入香港景點`)
}

const nightMarketRequest = generateItinerary(
  {
    ...baseRequest,
    countryCode: 'TW',
    countryName: '台灣',
    city: '台北',
    travelModeId: 'slow',
    travelModeLabel: '慢旅行',
  },
  { attractions, restaurants },
  { events, transitRules },
)
assert.ok(
  nightMarketRequest.days[0].events.some((e) => e.type === 'restaurant' && e.name_zh.includes('夜市')),
  '台北行程未包含夜市餐廳',
)

console.log(`   東京打卡：${tokyoAttractions.map((e) => e.name_zh).join('、')}`)
console.log(`   香港生態：${ecoAttractions.map((e) => e.name_zh).join('、')}`)
console.log(`   香港慢旅行：${slowAttractions.map((e) => `${e.name_zh} ${minutes(e)}分`).join('、')}`)
console.log(`   七天重複次數：${sevenRepeats}`)
console.log(`   十五天：days=${fifteenDay.itinerary.days.length}、使用次數 max=${maxUse} min=${minUse}、notice=${Boolean(fifteenDay.itinerary.notice)}`)
