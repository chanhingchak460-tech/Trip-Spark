/**
 * 全站資料配置（single source of truth）。
 *
 * 現階段範圍：只做香港首頁與指定互動，其他國家不準備任何內容。
 *
 * 日後擴展原則：為其他國家搜集資料時，只集中於當地較為有名的旅遊城市／縣份，
 * 不要一次過鋪滿整個國家；每個國家都以「熱門城市 → 城市內景點」的層級維護。
 */

export interface BrandConfig {
  name: string
  english: string
  fullName: string
  tagline: string
  description: string
}

export const BRAND: BrandConfig = {
  name: '旅朋友',
  english: 'TRIP SPARK',
  fullName: '旅朋友 TRIP SPARK',
  tagline: '用最少規劃時間，換一趟更順路的旅行。',
  description:
    '旅朋友幫你按目的地、日期、人數、預算與旅遊模式，快速整理出一份順路的行程建議。由香港出發，先玩熟香港，再慢慢走向世界。',
}

/* -------------------------------------------------------------------------- */
/* 導航                                                                        */
/* -------------------------------------------------------------------------- */

export type NavKey = 'planner' | 'advice' | 'railway' | 'about'

export interface NavItem {
  key: NavKey
  label: string
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'planner', label: '開始規劃' },
  { key: 'advice', label: '旅遊建議' },
  { key: 'railway', label: '鐵路路線圖' },
  { key: 'about', label: '關於我們' },
]

/* -------------------------------------------------------------------------- */
/* 旅遊建議下拉                                                                */
/* -------------------------------------------------------------------------- */

export interface AdviceItem {
  id: string
  label: string
}

export const ADVICE_ITEMS: AdviceItem[] = [
  { id: 'clothing', label: '穿衣建議' },
  { id: 'packing', label: '行李收拾清單' },
]

/* -------------------------------------------------------------------------- */
/* 目的地與城市                                                                */
/* -------------------------------------------------------------------------- */

export interface Destination {
  code: string
  name: string
  englishName: string
  enabled: boolean
  cities: string[]
}

export const DESTINATIONS: Destination[] = [
  {
    code: 'HK',
    name: '香港',
    englishName: 'Hong Kong',
    enabled: true,
    // 香港熱門旅遊區域示例；城市欄可自由輸入，不限於此清單。
    cities: ['中環', '銅鑼灣', '尖沙咀', '旺角', '深水埗', '赤柱', '大嶼山', '西貢'],
  },
  {
    code: 'JP',
    name: '日本',
    englishName: 'Japan',
    enabled: true,
    // 現有東京佔位資料；其他城市待補充後再開放。
    cities: ['東京', '大阪', '福岡', '名古屋', '北海道', '沖繩'],
  },
  {
    code: 'TW',
    name: '台灣',
    englishName: 'Taiwan',
    enabled: true,
    cities: ['台北', '台中', '高雄'],
  },
  {
    code: 'COMING_SOON',
    name: '其他國家（即將推出）',
    englishName: '',
    enabled: false,
    cities: [],
  },
]

export function findDestination(code: string): Destination | undefined {
  return DESTINATIONS.find((destination) => destination.code === code)
}

export function getCities(code: string): string[] {
  const destination = findDestination(code)
  return destination?.enabled ? destination.cities : []
}

/* -------------------------------------------------------------------------- */
/* 旅遊模式                                                                    */
/* -------------------------------------------------------------------------- */

export interface TravelMode {
  id: string
  label: string
}

export const TRAVEL_MODES: TravelMode[] = [
  { id: 'sightseeing', label: '觀光遊（打卡遊）' },
  { id: 'slow', label: '慢旅行' },
  { id: 'eco', label: '生態旅遊' },
  { id: 'adventure', label: '冒險旅遊' },
  { id: 'culture', label: '文化與宗教旅遊' },
]

export const TRAVELER_OPTIONS: number[] = Array.from({ length: 10 }, (_, index) => index + 1)

/* -------------------------------------------------------------------------- */
/* 鐵路路線圖                                                                  */
/* -------------------------------------------------------------------------- */

/*
 * 鐵路路線圖已改由 `data/hk/rail_operators.json` 提供：以「營運商 → 全網絡
 * 路線圖」組織，只保留港鐵、香港電車、山頂纜車、昂坪360 四個營運商，不再按
 * 地區或單一路線拆分。相關型別與載入見 `src/lib/catalog.ts` 與 `src/data/hk.ts`。
 */
