#!/usr/bin/env node
/** 檢查景點／餐廳的模式標籤、分區數量、夜市歸類與佔位資料。 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => JSON.parse(readFileSync(path.join(ROOT, p), 'utf8'))
const MODES = ['打卡遊', '慢旅行', '生態旅遊', '冒險旅遊', '文化與宗教旅遊']

const hkA = read('data/hk/attractions.json').items
const hkR = read('data/hk/restaurants.json').items
const jp = read('data/japan/places.json')
const tw = read('data/taiwan/places.json')
const failures = []

const jpCities = ['東京', '大阪', '福岡', '名古屋', '北海道', '沖繩']
const twCities = ['台北', '台中', '高雄']

for (const [label, items] of [
  ['HK 景點', hkA],
  ['HK 餐廳', hkR],
  ['日本景點', jp.attractions],
  ['日本餐廳', jp.restaurants],
  ['台灣景點', tw.attractions],
  ['台灣餐廳', tw.restaurants],
]) {
  for (const item of items) {
    const tags = Array.isArray(item.tags) ? item.tags : []
    if (!tags.some((tag) => MODES.includes(tag))) failures.push(`${label} ${item.id} 缺少模式標籤`)
  }
}

for (const item of [...jp.attractions, ...jp.restaurants, ...tw.attractions, ...tw.restaurants]) {
  if (item.is_placeholder !== true) failures.push(`${item.id} 未標記 is_placeholder`)
  if (!Array.isArray(item.source_urls) || item.source_urls.length === 0) {
    failures.push(`${item.id} 缺少 source_urls`)
  }
}

for (const city of jpCities) {
  const attractions = jp.attractions.filter((item) => item.area === city)
  const restaurants = jp.restaurants.filter((item) => item.area === city)
  if (attractions.length < 4) failures.push(`${city}：景點少於 4 個（${attractions.length}）`)
  if (restaurants.length < 3) failures.push(`${city}：餐廳少於 3 間（${restaurants.length}）`)
  const meals = new Set(restaurants.flatMap((item) => item.meal_types))
  for (const meal of ['早餐', '午餐', '晚餐']) {
    if (!meals.has(meal)) failures.push(`${city}：缺少可安排${meal}的餐廳`)
  }
}

for (const city of twCities) {
  const attractions = tw.attractions.filter((item) => item.area === city)
  const restaurants = tw.restaurants.filter((item) => item.area === city)
  if (attractions.length < 4) failures.push(`${city}：景點少於 4 個（${attractions.length}）`)
  if (restaurants.length < 3) failures.push(`${city}：餐廳少於 3 間（${restaurants.length}）`)
}

const nightMarketIds = [
  'restaurant_tw_taipei_shilin',
  'restaurant_tw_taipei_ningxia',
  'restaurant_tw_taipei_raohe',
  'restaurant_tw_taichung_fengjia',
  'restaurant_tw_kaohsiung_liuhe',
]
for (const id of nightMarketIds) {
  const item = tw.restaurants.find((restaurant) => restaurant.id === id)
  if (!item) {
    failures.push(`缺少夜市餐廳 ${id}`)
    continue
  }
  const { min, max } = item.price_range_hkd ?? {}
  if (!(min === 50 && max === 200)) failures.push(`${item.name_zh}：夜市價格應為 HKD 50–200`)
}
if (tw.attractions.some((item) => item.id.includes('shilin'))) {
  failures.push('士林夜市仍留在景點陣列')
}

const counts = {}
for (const mode of MODES) {
  counts[mode] = [...hkA, ...hkR].filter((item) => item.tags.includes(mode)).length
}

console.log(`HK 景點 ${hkA.length}、HK 餐廳 ${hkR.length}`)
console.log(`日本景點 ${jp.attractions.length}、餐廳 ${jp.restaurants.length}（6 區）；台灣景點 ${tw.attractions.length}、餐廳 ${tw.restaurants.length}（3 區）`)
console.log('HK 模式標籤覆蓋：', counts)
if (failures.length > 0) {
  console.error('❌ 景點／餐廳資料檢查失敗：')
  failures.forEach((f) => console.error(' -', f))
  process.exitCode = 1
} else {
  console.log('✅ 模式標籤、分區數量、夜市歸類檢查通過')
}
