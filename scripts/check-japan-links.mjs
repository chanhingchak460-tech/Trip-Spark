#!/usr/bin/env node
/**
 * 檢查日本路線圖所有外部連結是否公開可訪問（零依賴）。
 *
 * 用法：node scripts/check-japan-links.mjs
 * 任何非 2xx 連結都會令 exit code 為 1；輸出官方／第三方數量。
 */

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const file = JSON.parse(
  readFileSync(path.join(ROOT, 'data', 'japan', 'rail_operators.json'), 'utf8'),
)

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

const links = []
for (const region of file.regions) {
  if (region.comprehensive_map) {
    links.push({
      label: `${region.region_name_zh}（綜合圖）`,
      url: region.comprehensive_map.map_url,
      thirdParty: region.comprehensive_map.source_name.includes('第三方'),
    })
  }
  for (const operator of region.operators) {
    for (const map of operator.maps) {
      links.push({
        label: `${region.region_name_zh}・${operator.operator_name_zh}`,
        url: map.map_url,
        thirdParty: map.source_name.includes('第三方'),
      })
    }
  }
}

let failures = 0
let official = 0
let thirdParty = 0
let local = 0

for (const link of links) {
  if (!/^https?:/.test(link.url)) {
    local += 1
    if (!existsSync(path.join(ROOT, 'public', link.url))) {
      failures += 1
      console.error(`❌ 缺少本地檔案 ${link.url}`)
    }
    continue
  }

  if (link.thirdParty) thirdParty += 1
  else official += 1

  let status = 0
  try {
    const response = await fetch(link.url, {
      redirect: 'follow',
      headers: { 'user-agent': UA, accept: 'text/html,application/pdf,image/*,*/*' },
      signal: AbortSignal.timeout(20000),
    })
    status = response.status
  } catch {
    status = 0
  }
  if (status < 200 || status >= 400) {
    failures += 1
    console.error(`❌ ${status || 'ERR'} ${link.label} ${link.url}`)
  }
}

console.log(
  `連結檢查：${links.length} 條（官方 ${official}、第三方 ${thirdParty}、本站檔案 ${local}），失敗 ${failures} 條`,
)
if (failures > 0) process.exitCode = 1
