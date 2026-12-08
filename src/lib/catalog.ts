/**
 * 香港靜態資料契約（data/hk/*.json）的型別與純函式工具。
 *
 * 契約來源：`data/hk/attractions.json`、`restaurants.json`、`rail_operators.json`。
 * 資料在 build time 匯入，前端只讀取，不會在 runtime 呼叫任何 API 或 LLM。
 * 修改 schema 時，請同步更新此檔與 `scripts/validate-data.mjs`。
 */

/* -------------------------------------------------------------------------- */
/* 共用                                                                        */
/* -------------------------------------------------------------------------- */

export interface Coordinates {
  lat: number
  lng: number
}

/** 不確定時一律用 null，不要猜測。 */
export interface Accessibility {
  step_free: boolean | null
  elderly_friendly: boolean | null
  stroller_friendly: boolean | null
  note: string
}

export interface ContentMetadata {
  schema_version: string
  region: string
  locale: string
  last_updated: string
  source_policy: string
  disclaimer: string
}

export type AttractionCategory =
  | '歷史文化'
  | '自然生態'
  | '打卡地標'
  | '博物館'
  | '市集'
  | '宗教場所'
  | '親子場所'
  | '購物區'
  | '表演場地'
  | '其他'

export type PriceLevel = '免費' | '$' | '$$' | '$$$' | '$$$$'

export type MealType = '早餐' | '午餐' | '下午茶' | '晚餐' | '宵夜'

export type MapType = 'pdf' | 'image' | 'interactive'

/** 站內顯示的路線圖圖片（存於 public/rail/，路徑相對於站台根目錄）。 */
export interface RailMapImage {
  src: string
  width: number
  height: number
  alt: string
  license_note: string
}

/* -------------------------------------------------------------------------- */
/* 觀光點                                                                      */
/* -------------------------------------------------------------------------- */

export interface Attraction {
  id: string
  name_zh: string
  name_en: string
  category: AttractionCategory
  district: string
  area: string
  coordinates: Coordinates | null
  coord_is_estimated?: boolean
  is_placeholder?: boolean
  description_short: string
  tags: string[]
  recommended_duration_minutes: number
  price_level: PriceLevel
  opening_hours_note: string
  accessibility: Accessibility
  official_url: string | null
  source_urls: string[]
  last_verified: string
}

/* -------------------------------------------------------------------------- */
/* 餐廳                                                                        */
/* -------------------------------------------------------------------------- */

export interface Restaurant {
  id: string
  name_zh: string
  name_en: string
  cuisine: string[]
  district: string
  area: string
  coordinates: Coordinates | null
  coord_is_estimated?: boolean
  is_placeholder?: boolean
  description_short: string
  price_range_hkd: { min: number; max: number }
  tabelog_score?: number
  is_chain?: boolean
  tabelog_url?: string
  meal_types: MealType[]
  dietary_options: string[]
  tags: string[]
  opening_hours_note: string
  reservation_required: boolean | null
  accessibility: Accessibility
  official_url: string | null
  source_urls: string[]
  last_verified: string
}

/* -------------------------------------------------------------------------- */
/* 鐵路營運商                                                                  */
/* -------------------------------------------------------------------------- */

export interface RailMap {
  map_id: string
  map_name_zh: string
  map_type: MapType
  map_url: string
  source_name: string
  source_url?: string
  includes: string[]
  notes: string
  image?: RailMapImage
  original_filename?: string
}

export interface ComprehensiveMap {
  map_url: string
  map_type: MapType
  source_name: string
  notes: string
}

export interface RailRegion {
  region_id: string
  region_name_zh: string
  nearby_areas?: string[]
  comprehensive_map?: ComprehensiveMap
  empty_message?: string
  operators: RailOperator[]
}

export interface RailCountry {
  country_id: string
  country_name_zh: string
  country_name_en?: string
  regions: RailRegion[]
}

export interface JapanRailFile {
  metadata: ContentMetadata
  regions: RailRegion[]
}

export interface TaiwanRailFile {
  metadata: ContentMetadata
  country: RailCountry
}

export interface RailOperator {
  operator_id: string
  operator_name_zh: string
  operator_name_en: string
  operator_type: string
  coverage_note: string
  maps: RailMap[]
}

/* -------------------------------------------------------------------------- */
/* 節慶活動                                                                    */
/* -------------------------------------------------------------------------- */

export interface HkEvent {
  event_id: string
  name_zh: string
  months: number[]
  period_note: string
  description: string
  area: string
  start_time: string
  duration_minutes: number
  source_name: string
  source_url: string
}

export interface EventFile {
  metadata: ContentMetadata
  events: HkEvent[]
}

/* -------------------------------------------------------------------------- */
/* 靜態交通規則                                                                */
/* -------------------------------------------------------------------------- */

export interface TransitRule {
  from_area: string
  to_area: string
  mode: string
  duration_minutes: number
  distance_m: number
  route_summary: string
}

export interface TransitRuleFile {
  metadata: ContentMetadata
  rules: TransitRule[]
}

/* -------------------------------------------------------------------------- */
/* 檔案層                                                                      */
/* -------------------------------------------------------------------------- */

export interface AttractionFile {
  metadata: ContentMetadata
  items: Attraction[]
}

export interface RestaurantFile {
  metadata: ContentMetadata
  items: Restaurant[]
}

export interface RailOperatorFile {
  metadata: ContentMetadata
  operators: RailOperator[]
}

/* -------------------------------------------------------------------------- */
/* 顯示與篩選工具                                                              */
/* -------------------------------------------------------------------------- */

/** 例如「約 1 小時 30 分鐘」；用於卡片上的建議停留時間。 */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '彈性'
  if (minutes < 60) return `約 ${minutes} 分鐘`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (rest === 0) return `約 ${hours} 小時`
  return `約 ${hours} 小時 ${rest} 分鐘`
}

/** 例如「HKD 60–150」；零元或無資料時回退為「未提供」。 */
export function formatPriceRange(range: { min: number; max: number }): string {
  const formatter = new Intl.NumberFormat('zh-HK', { maximumFractionDigits: 0 })
  if (range.min === range.max) return `HKD ${formatter.format(range.min)}`
  return `HKD ${formatter.format(range.min)}–${formatter.format(range.max)}`
}

/**
 * 把無障礙欄位整理成一句人話。
 * 全部為 null 時如實顯示「未確認無障礙資訊」，不假設可行或不可行。
 */
export function accessibilitySummary(accessibility: Accessibility): string {
  const parts: string[] = []
  if (accessibility.step_free === true) parts.push('無梯級')
  if (accessibility.step_free === false) parts.push('有梯級')
  if (accessibility.elderly_friendly === true) parts.push('長者友善')
  if (accessibility.elderly_friendly === false) parts.push('長者較不便')
  if (accessibility.stroller_friendly === true) parts.push('嬰兒車可行')
  if (accessibility.stroller_friendly === false) parts.push('嬰兒車較難')
  return parts.length > 0 ? parts.join('、') : '未確認無障礙資訊'
}

/**
 * 推薦排序用的無障礙友好度：
 * - true：至少一項明確標示友好
 * - false：兩項都明確標示不友好
 * - null：資料不足，維持中性
 */
export function accessibilityFriendliness(
  accessibility: Accessibility,
): boolean | null {
  const flags = [accessibility.elderly_friendly, accessibility.stroller_friendly]
  if (flags.some((flag) => flag === true)) return true
  if (flags.every((flag) => flag === false)) return false
  return null
}
