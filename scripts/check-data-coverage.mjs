#!/usr/bin/env node
/**
 * 資料覆蓋率自檢（零依賴、只讀本地 JSON）。
 *
 * 用法：node scripts/check-data-coverage.mjs
 * 未達門檻時以 exit code 1 結束。
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (name) => JSON.parse(readFileSync(path.join(ROOT, 'data', 'hk', name), 'utf8'))

const attractions = read('attractions.json').items
const restaurants = read('restaurants.json').items
const events = read('events.json').events

const NEW_AREAS = new Set(['大嶼山', '西貢', '赤柱'])
const failures = []

const attrByArea = new Map()
for (const item of attractions) {
  attrByArea.set(item.area, (attrByArea.get(item.area) ?? 0) + 1)
}
const restByArea = new Map()
for (const item of restaurants) {
  restByArea.set(item.area, (restByArea.get(item.area) ?? 0) + 1)
}
const breakfastByArea = new Map()
for (const item of restaurants) {
  if (item.meal_types.includes('早餐')) {
    breakfastByArea.set(item.area, (breakfastByArea.get(item.area) ?? 0) + 1)
  }
}
const nightCount = attractions.filter(
  (item) =>
    item.tags.includes('夜景') ||
    item.tags.includes('夜市') ||
    item.category === '購物區',
).length

console.log(`景點總數：${attractions.length}`)
console.log(`餐廳總數：${restaurants.length}`)
console.log(`節慶總數：${events.length}`)
console.log(`夜景／夜市／購物區景點：${nightCount}`)
console.log('每區景點／餐廳／早餐：')
for (const area of attrByArea.keys()) {
  const a = attrByArea.get(area) ?? 0
  const r = restByArea.get(area) ?? 0
  const b = breakfastByArea.get(area) ?? 0
  console.log(`  ${area}：景點 ${a}、餐廳 ${r}、早餐 ${b}`)
  const minAttr = NEW_AREAS.has(area) ? 5 : 8
  if (a < minAttr) failures.push(`${area} 景點 ${a} < ${minAttr}`)
  if (r < 8) failures.push(`${area} 餐廳 ${r} < 8`)
  if (b < 2) failures.push(`${area} 早餐 ${b} < 2`)
}
if (nightCount < 10) failures.push(`夜遊景點 ${nightCount} < 10`)
if (events.length < 9) failures.push(`節慶 ${events.length} < 9`)

if (failures.length > 0) {
  console.error('\n❌ 覆蓋率不足：')
  failures.forEach((failure) => console.error(`   - ${failure}`))
  process.exitCode = 1
} else {
  console.log('\n✅ 資料覆蓋率達標')
}
