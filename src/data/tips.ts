/** 旅遊建議靜態資料（全球通用原則，不含特定國家法規）。 */
import tipsJson from '../../data/tips.json'

export interface TravelTip {
  id: string
  label: string
  points: string[]
}

export const TRAVEL_TIPS: TravelTip[] = (tipsJson as { items: TravelTip[] }).items
