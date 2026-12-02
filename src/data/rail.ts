/**
 * 鐵路路線圖國家資料（香港＋日本），全部為本地靜態資料。
 *
 * 香港沿用 `data/hk/rail_operators.json`；日本由 `data/japan/rail_operators.json`
 * 匯入，路線圖檔案存於 `public/rail/japan/`。不呼叫任何 API。
 */

import japanJson from '../../data/japan/rail_operators.json'
import type { JapanRailFile, RailCountry } from '../lib/catalog'
import { HK_RAIL_OPERATORS } from './hk'

export const JAPAN_RAIL_FILE = japanJson as JapanRailFile

export const RAIL_COUNTRIES: RailCountry[] = [
  {
    country_id: 'hk',
    country_name_zh: '香港',
    country_name_en: 'Hong Kong',
    regions: [
      {
        region_id: 'hk',
        region_name_zh: '香港',
        operators: HK_RAIL_OPERATORS,
      },
    ],
  },
  JAPAN_RAIL_FILE.country,
]
