#!/usr/bin/env node
/** 日本餐廳 Tabelog 門檻：非連鎖必須 ≥3.0；連鎖可豁免。 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const data = JSON.parse(readFileSync(path.join(ROOT, 'data/japan/places.json'), 'utf8'))
const restaurants = data.restaurants
const failures = []
const byArea = new Map()

for (const item of restaurants) {
  const score = item.tabelog_score
  const chain = item.is_chain === true
  if (typeof score === 'number' && (score < 0 || score > 5)) {
    failures.push(`${item.name_zh}：tabelog_score 必須 0–5（現為 ${score}）`)
  }
  if (!chain && !(typeof score === 'number' && score >= 3)) {
    failures.push(`${item.name_zh}：非連鎖但 Tabelog 分數不足 3（${score ?? '未填'}）`)
  }
  if (!chain && typeof score !== 'number') {
    failures.push(`${item.name_zh}：非連鎖必須填 tabelog_score`)
  }
  const area = item.area
  if (!byArea.has(area)) byArea.set(area, [])
  byArea.get(area).push(item)
}

for (const [area, items] of byArea) {
  const meals = new Set(items.flatMap((item) => item.meal_types))
  for (const meal of ['早餐', '午餐', '晚餐']) {
    if (!meals.has(meal)) failures.push(`${area}：缺少可安排「${meal}」的餐廳`)
  }
}

console.log(`日本餐廳 ${restaurants.length} 間，分區：`)
for (const [area, items] of byArea) {
  const nonChain = items.filter((item) => item.is_chain !== true)
  const min = Math.min(...nonChain.map((item) => item.tabelog_score ?? 5))
  console.log(` - ${area}：${items.length} 間（非連鎖最低 ${Number.isFinite(min) ? min.toFixed(2) : '—'}）`)
}
if (failures.length > 0) {
  console.error('❌ Tabelog 檢查失敗：')
  failures.forEach((f) => console.error(' -', f))
  process.exitCode = 1
} else {
  console.log('✅ 日本餐廳 Tabelog／連鎖檢查通過')
}
