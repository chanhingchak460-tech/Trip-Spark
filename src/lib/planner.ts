import { findDestination, TRAVEL_MODES } from '../data/options'

/* -------------------------------------------------------------------------- */
/* Types                                                                       */
/* -------------------------------------------------------------------------- */

export interface PlannerValues {
  country: string
  city: string
  startDate: string
  endDate: string
  travelers: number
  needsSupport: boolean
  budget: string
  travelMode: string
}

export type PlannerField = keyof PlannerValues
/** 需要驗證的欄位；「同行需要」是 optional，不參與必填驗證。 */
export type ValidatedField = Exclude<PlannerField, 'needsSupport'>

export type PlannerErrors = Partial<Record<ValidatedField, string>>

export interface PlannerRequest {
  countryName: string
  city: string
  startDate: string
  endDate: string
  travelers: number
  needsSupport: boolean
  budget: number
  travelModeLabel: string
}

export interface SampleTrip {
  id: string
  title: string
  area: string
  duration: string
  pace: string
  estimatedBudgetHkd: number
  summary: string
  highlights: string[]
  tags: string[]
}

/* -------------------------------------------------------------------------- */
/* 表單欄位順序（同時用於「聚焦第一個錯誤欄位」）                               */
/* -------------------------------------------------------------------------- */

export const FIELD_ORDER: ValidatedField[] = [
  'country',
  'city',
  'startDate',
  'endDate',
  'travelers',
  'budget',
  'travelMode',
]

export const FIELD_IDS: Record<ValidatedField, string> = {
  country: 'planner-country',
  city: 'planner-city',
  startDate: 'planner-start-date',
  endDate: 'planner-end-date',
  travelers: 'planner-travelers',
  budget: 'planner-budget',
  travelMode: 'planner-travel-mode',
}

/* -------------------------------------------------------------------------- */
/* 日期與數字工具                                                              */
/* -------------------------------------------------------------------------- */

/** 以本地時間輸出 YYYY-MM-DD，避免 `toISOString()` 的 UTC 時區偏移。 */
export function todayISO(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseISODate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }
  return date
}

export function isValidISODate(value: string): boolean {
  return parseISODate(value) !== null
}

export function formatDateZh(value: string): string {
  const date = parseISODate(value)
  if (!date) return value
  const dateText = new Intl.DateTimeFormat('zh-HK', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
  const weekday = new Intl.DateTimeFormat('zh-HK', { weekday: 'short' }).format(date)
  return `${dateText}（${weekday}）`
}

export function formatHkd(value: number): string {
  return `HKD ${new Intl.NumberFormat('zh-HK', { maximumFractionDigits: 0 }).format(value)}`
}

/** 預算只保留 0–9；貼上內容亦會經過此函式。 */
export function sanitizeBudget(raw: string): string {
  return raw.replace(/[^0-9]/g, '')
}

/* -------------------------------------------------------------------------- */
/* 驗證                                                                        */
/* -------------------------------------------------------------------------- */

export const BUDGET_PATTERN = /^[1-9][0-9]*$/

export function validatePlanner(values: PlannerValues, today = todayISO()): PlannerErrors {
  const errors: PlannerErrors = {}

  const destination = findDestination(values.country)
  if (!values.country) {
    errors.country = '請選擇旅遊國家'
  } else if (!destination?.enabled) {
    errors.country = '請選擇有效的旅遊國家'
  }

  /* 香港行程可不指定城市；其他國家仍要求填寫。 */
  if (destination?.code !== 'HK' && !values.city.trim()) {
    errors.city = '請輸入或選擇城市'
  }

  const start = parseISODate(values.startDate)
  if (!values.startDate) {
    errors.startDate = '請選擇旅遊開始日期'
  } else if (!start) {
    errors.startDate = '請選擇有效的開始日期'
  } else if (values.startDate < today) {
    errors.startDate = '開始日期不可早於今天'
  }

  if (!values.endDate) {
    errors.endDate = '請選擇旅遊結束日期'
  } else if (!isValidISODate(values.endDate)) {
    errors.endDate = '請選擇有效的結束日期'
  } else if (start && values.endDate < values.startDate) {
    errors.endDate = '結束日期不可早於開始日期'
  }

  if (
    !Number.isInteger(values.travelers) ||
    values.travelers < 1 ||
    values.travelers > 10
  ) {
    errors.travelers = '請選擇 1–10 人的旅行人數'
  }

  if (!values.budget) {
    errors.budget = '請輸入每人每日預算'
  } else if (
    !BUDGET_PATTERN.test(values.budget) ||
    !Number.isSafeInteger(Number(values.budget))
  ) {
    errors.budget = '預算必須為正整數（只可輸入 0–9 數字）'
  }

  if (!values.travelMode) {
    errors.travelMode = '請選擇旅遊模式'
  } else if (!TRAVEL_MODES.some((mode) => mode.id === values.travelMode)) {
    errors.travelMode = '請選擇有效的旅遊模式'
  }

  return errors
}

export function buildPlannerRequest(
  values: PlannerValues,
  today = todayISO(),
): PlannerRequest | null {
  if (Object.keys(validatePlanner(values, today)).length > 0) return null

  const destination = findDestination(values.country)
  const mode = TRAVEL_MODES.find((item) => item.id === values.travelMode)

  if (!destination || !mode) return null

  return {
    countryName: destination.name,
    city: values.city.trim(),
    startDate: values.startDate,
    endDate: values.endDate,
    travelers: values.travelers,
    needsSupport: values.needsSupport,
    budget: Number(values.budget),
    travelModeLabel: mode.label,
  }
}

/* -------------------------------------------------------------------------- */
/* 捲動                                                                        */
/* -------------------------------------------------------------------------- */

export function scrollToId(id: string, reducedMotion = false): void {
  const element = document.getElementById(id)
  if (!element) return
  element.scrollIntoView({
    behavior: reducedMotion ? 'auto' : 'smooth',
    block: 'start',
  })
}
