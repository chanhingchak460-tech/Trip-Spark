/**
 * 行程引擎使用的合併靜態資料：香港（完整）＋日本東京／台灣台北（標記為佔位示例）。
 * 全部在建置期匯入，執行期不呼叫任何 API。
 */

import japanPlaces from '../../data/japan/places.json'
import taiwanPlaces from '../../data/taiwan/places.json'
import type { Attraction, Restaurant } from '../lib/catalog'
import { HK_ATTRACTIONS, HK_RESTAURANTS } from './hk'

export const ALL_ATTRACTIONS: Attraction[] = [
  ...HK_ATTRACTIONS,
  ...((japanPlaces as { attractions: Attraction[] }).attractions),
  ...((taiwanPlaces as { attractions: Attraction[] }).attractions),
]

export const ALL_RESTAURANTS: Restaurant[] = [
  ...HK_RESTAURANTS,
  ...((japanPlaces as { restaurants: Restaurant[] }).restaurants),
  ...((taiwanPlaces as { restaurants: Restaurant[] }).restaurants),
]
