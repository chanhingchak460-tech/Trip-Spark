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

const attractions = readJson('data/hk/attractions.json').items
const restaurants = readJson('data/hk/restaurants.json').items
const events = readJson('data/hk/events.json').events
const transitRules = readJson('data/hk/transit_rules.json').rules

const attractionIds = new Set(attractions.map((item) => item.id))
const restaurantIds = new Set(restaurants.map((item) => item.id))

const baseRequest = {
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
    assert.ok(day.stop_count >= 5 && day.stop_count <= 6, `${label} 停留點數不是 5–6`)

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
  transitModes.includes('港鐵') || transitModes.includes('渡輪') || transitModes.includes('港鐵或天星小輪'),
  `交通方式過於單一：${[...new Set(transitModes)].join('／')}`,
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

/* 測試 3：非節慶月份，夜遊應為景點 */
const summer = checkRequest(
  { ...baseRequest, startDate: '2026-07-10', endDate: '2026-07-11' },
  '暑假',
)
const summerNight = summer.itinerary.days[0].events.at(-1)
assert.equal(summerNight.type, 'attraction', '非節慶月份夜遊應為景點')

console.log('✅ 行程引擎測試通過')
console.log(`   三天行程：${threeDay.itinerary.days.length} 天，交通方式：${[...new Set(transitModes)].join('、')}`)
console.log(`   景點使用：${new Set(attractionRefs).size} 個（跨日無重複）`)
console.log(`   節慶：${threeDay.itinerary.days.map((day) => day.events.at(-1).name_zh).join('、')}`)
console.log(`   一天行程：Tab 顯示 = ${oneDay.daysWithTabs}`)
console.log(`   暑假夜遊：${summerNight.name_zh}（${summerNight.type}）`)
