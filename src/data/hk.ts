/**
 * 香港靜態資料載入層。
 *
 * `data/hk/*.json` 在 build time 匯入並打包，前端只讀取已整理好的靜態內容：
 * 不在 runtime fetch、不呼叫任何 API 或 LLM，公開使用時零 token。
 * 資料更新流程：修改 JSON → `pnpm validate:data` → `pnpm build` → 重新部署。
 */

import attractionsJson from '../../data/hk/attractions.json'
import eventsJson from '../../data/hk/events.json'
import railOperatorsJson from '../../data/hk/rail_operators.json'
import restaurantsJson from '../../data/hk/restaurants.json'
import transitRulesJson from '../../data/hk/transit_rules.json'
import type {
  Attraction,
  AttractionFile,
  EventFile,
  HkEvent,
  RailOperator,
  RailOperatorFile,
  Restaurant,
  RestaurantFile,
  TransitRule,
  TransitRuleFile,
} from '../lib/catalog'

export const HK_ATTRACTIONS_FILE = attractionsJson as AttractionFile
export const HK_RESTAURANTS_FILE = restaurantsJson as RestaurantFile
export const HK_RAIL_OPERATORS_FILE = railOperatorsJson as RailOperatorFile

export const HK_ATTRACTIONS: Attraction[] = HK_ATTRACTIONS_FILE.items
export const HK_RESTAURANTS: Restaurant[] = HK_RESTAURANTS_FILE.items
export const HK_RAIL_OPERATORS: RailOperator[] = HK_RAIL_OPERATORS_FILE.operators

export const HK_EVENTS_FILE = eventsJson as EventFile
export const HK_EVENTS: HkEvent[] = HK_EVENTS_FILE.events

export const HK_TRANSIT_RULES_FILE = transitRulesJson as TransitRuleFile
export const HK_TRANSIT_RULES: TransitRule[] = HK_TRANSIT_RULES_FILE.rules

/** 三份檔案共用同一份 metadata；以景點檔為準。 */
export const HK_CONTENT_METADATA = HK_ATTRACTIONS_FILE.metadata
