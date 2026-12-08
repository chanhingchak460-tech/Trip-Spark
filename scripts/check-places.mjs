#!/usr/bin/env node
/** 檢查景點／餐廳的模式標籤與佔位資料（零依賴）。 */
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

for (const [label, items] of [
  ['HK 景點', hkA],
  ['HK 餐廳', hkR],
  ['東京景點', jp.attractions],
  ['東京餐廳', jp.restaurants],
  ['台北景點', tw.attractions],
  ['台北餐廳', tw.restaurants],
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

const counts = {}
for (const mode of MODES) {
  counts[mode] = [...hkA, ...hkR].filter((item) => item.tags.includes(mode)).length
}

console.log(`HK 景點 ${hkA.length}、HK 餐廳 ${hkR.length}；東京佔位 ${jp.attractions.length + jp.restaurants.length}；台北佔位 ${tw.attractions.length + tw.restaurants.length}`)
console.log('模式標籤覆蓋：', counts)
if (failures.length > 0) {
  console.error('❌ 佔位／標籤檢查失敗：')
  failures.forEach((f) => console.error(' -', f))
  process.exitCode = 1
} else {
  console.log('✅ 模式標籤與佔位資料檢查通過')
}
