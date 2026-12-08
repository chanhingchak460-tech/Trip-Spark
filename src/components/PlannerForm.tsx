import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  DESTINATIONS,
  TRAVELER_OPTIONS,
  TRAVEL_MODES,
  getCities,
} from '../data/options'
import {
  buildPlannerRequest,
  FIELD_IDS,
  FIELD_ORDER,
  sanitizeBudget,
  todayISO,
  validatePlanner,
} from '../lib/planner'
import type {
  PlannerErrors,
  PlannerRequest,
  PlannerValues,
  ValidatedField,
} from '../lib/planner'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useReveal } from '../hooks/useReveal'
import './PlannerForm.css'

const INITIAL_VALUES: PlannerValues = {
  country: 'HK',
  city: '',
  startDate: '',
  endDate: '',
  travelers: 1,
  needsSupport: false,
  budget: '',
  travelMode: '',
}

function ariaDescribedBy(...ids: Array<string | false | undefined>): string | undefined {
  const value = ids.filter(Boolean).join(' ')
  return value || undefined
}

interface PlannerFormProps {
  onPlanSubmit: (request: PlannerRequest) => void
}

export function PlannerForm({ onPlanSubmit }: PlannerFormProps) {
  const [values, setValues] = useState<PlannerValues>(INITIAL_VALUES)
  const [errors, setErrors] = useState<PlannerErrors>({})
  const reducedMotion = usePrefersReducedMotion()
  const revealRef = useReveal<HTMLElement>()

  const today = todayISO()
  const cities = getCities(values.country)
  const cityOptional = values.country === 'HK'

  const clearError = (field: ValidatedField) => {
    setErrors((previous) => {
      if (!previous[field]) return previous
      const next = { ...previous }
      delete next[field]
      return next
    })
  }

  const update = <K extends keyof PlannerValues,>(
    field: K,
    value: PlannerValues[K],
  ) => {
    setValues((previous) => ({ ...previous, [field]: value }))
    if (field !== 'needsSupport') clearError(field as ValidatedField)
  }

  const handleCountryChange = (code: string) => {
    setValues((previous) => ({ ...previous, country: code, city: '' }))
    clearError('country')
    clearError('city')
  }

  const handleStartDateChange = (value: string) => {
    setValues((previous) => {
      const shouldClearEnd = Boolean(
        previous.endDate && value && previous.endDate < value,
      )
      return {
        ...previous,
        startDate: value,
        endDate: shouldClearEnd ? '' : previous.endDate,
      }
    })

    clearError('startDate')
    if (values.endDate && value && values.endDate < value) {
      clearError('endDate')
    }
  }

  const focusFirstError = (nextErrors: PlannerErrors) => {
    const firstField = FIELD_ORDER.find((field) => nextErrors[field])
    if (!firstField) return

    window.requestAnimationFrame(() => {
      const element = document.getElementById(FIELD_IDS[firstField])
      element?.focus({ preventScroll: true })
      element?.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'center',
      })
    })
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors = validatePlanner(values, todayISO())
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      focusFirstError(nextErrors)
      return
    }

    const request = buildPlannerRequest(values, todayISO())
    if (!request) return

    setErrors({})
    onPlanSubmit(request)
  }

  return (
    <section
      ref={revealRef}
      id="planner"
      className="planner section"
      aria-labelledby="planner-title"
    >
      <div className="container">
        <div className="section-head" data-reveal>
          <p className="section-eyebrow">開始規劃</p>
          <h2 className="section-title" id="planner-title">
            告訴我們你的旅行想法
          </h2>
          <p className="section-lead">
            目的地、日期、人數、預算與旅遊模式，六項資料就夠。現階段先專心玩香港。
          </p>
        </div>

        <form
          className="planner__card"
          onSubmit={handleSubmit}
          noValidate
          data-reveal
        >
          <div className="form-grid">
            {/* 1. 國家 + 城市 */}
            <div className="field">
              <label className="field__label" htmlFor="planner-country">
                旅遊國家
              </label>
              <div className="select-wrap">
                <select
                  id="planner-country"
                  className="field__control"
                  value={values.country}
                  onChange={(event) => handleCountryChange(event.target.value)}
                  aria-invalid={Boolean(errors.country)}
                  aria-describedby={ariaDescribedBy(
                    'planner-country-hint',
                    errors.country && 'planner-country-error',
                  )}
                >
                  {DESTINATIONS.map((destination) => (
                    <option
                      key={destination.code}
                      value={destination.code}
                      disabled={!destination.enabled}
                    >
                      {destination.name}
                    </option>
                  ))}
                </select>
                <span className="select-wrap__chevron" aria-hidden="true" />
              </div>
              <p className="field__hint" id="planner-country-hint">
                已開放香港、日本 6 區及台灣 3 區；其餘地區陸續加入。
              </p>
              {errors.country && (
                <p className="field__error" id="planner-country-error" role="alert">
                  {errors.country}
                </p>
              )}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="planner-city">
                城市
                {cityOptional && (
                  <span className="field__optional">（選填）</span>
                )}
              </label>
              <input
                id="planner-city"
                className="field__control"
                type="text"
                value={values.city}
                onChange={(event) => update('city', event.target.value)}
                list="planner-city-options"
                placeholder={cityOptional ? '選填，例如：中環、西貢' : cities.length > 0 ? `例如：${cities.join('、')}` : '例如：城市名稱'}
                autoComplete="off"
                aria-invalid={Boolean(errors.city)}
                aria-describedby={ariaDescribedBy(
                  'planner-city-hint',
                  errors.city && 'planner-city-error',
                )}
              />
              <datalist id="planner-city-options">
                {cities.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
              <p className="field__hint" id="planner-city-hint">
                {cityOptional
                  ? '香港行程可不填城市；填寫可獲得更聚焦的建議。'
                  : '可直接輸入，或從熱門區域選取。'}
              </p>
              {errors.city && (
                <p className="field__error" id="planner-city-error" role="alert">
                  {errors.city}
                </p>
              )}
            </div>

            {/* 2. 日期 */}
            <div className="field">
              <label className="field__label" htmlFor="planner-start-date">
                旅遊開始日期
              </label>
              <input
                id="planner-start-date"
                className="field__control field__control--date"
                type="date"
                value={values.startDate}
                min={today}
                onChange={(event) => handleStartDateChange(event.target.value)}
                aria-invalid={Boolean(errors.startDate)}
                aria-describedby={ariaDescribedBy(
                  errors.startDate && 'planner-start-date-error',
                )}
              />
              {errors.startDate && (
                <p
                  className="field__error"
                  id="planner-start-date-error"
                  role="alert"
                >
                  {errors.startDate}
                </p>
              )}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="planner-end-date">
                旅遊結束日期
              </label>
              <input
                id="planner-end-date"
                className="field__control field__control--date"
                type="date"
                value={values.endDate}
                min={values.startDate || today}
                onChange={(event) => update('endDate', event.target.value)}
                aria-invalid={Boolean(errors.endDate)}
                aria-describedby={ariaDescribedBy(
                  errors.endDate && 'planner-end-date-error',
                )}
              />
              {errors.endDate && (
                <p className="field__error" id="planner-end-date-error" role="alert">
                  {errors.endDate}
                </p>
              )}
            </div>

            {/* 3. 人數 + 同行需要 */}
            <div className="field">
              <label className="field__label" htmlFor="planner-travelers">
                旅行人數
              </label>
              <div className="select-wrap">
                <select
                  id="planner-travelers"
                  className="field__control"
                  value={values.travelers}
                  onChange={(event) => update('travelers', Number(event.target.value))}
                  aria-invalid={Boolean(errors.travelers)}
                  aria-describedby={ariaDescribedBy(
                    errors.travelers && 'planner-travelers-error',
                  )}
                >
                  {TRAVELER_OPTIONS.map((count) => (
                    <option key={count} value={count}>
                      {count} 人
                    </option>
                  ))}
                </select>
                <span className="select-wrap__chevron" aria-hidden="true" />
              </div>
              {errors.travelers && (
                <p className="field__error" id="planner-travelers-error" role="alert">
                  {errors.travelers}
                </p>
              )}

              <div className="checkbox">
                <input
                  className="checkbox__input"
                  type="checkbox"
                  id="planner-support"
                  checked={values.needsSupport}
                  onChange={(event) =>
                    update('needsSupport', event.target.checked)
                  }
                />
                <label className="checkbox__label" htmlFor="planner-support">
                  <span className="checkbox__box" aria-hidden="true">
                    <svg viewBox="0 0 12 10" focusable="false">
                      <path
                        d="M1 5.2 4.2 8.4 11 1.4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span>同行有幼童、長者或行動不便者</span>
                </label>
              </div>
            </div>

            {/* 4. 預算 */}
            <div className="field">
              <label className="field__label" htmlFor="planner-budget">
                每人每日預算（HKD）
              </label>
              <div className={`input-prefix${errors.budget ? ' is-invalid' : ''}`}>
                <span className="input-prefix__label" aria-hidden="true">
                  HKD
                </span>
                <input
                  id="planner-budget"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  placeholder="800"
                  value={values.budget}
                  onChange={(event) =>
                    update('budget', sanitizeBudget(event.target.value))
                  }
                  aria-invalid={Boolean(errors.budget)}
                  aria-describedby={ariaDescribedBy(
                    'planner-budget-hint',
                    errors.budget && 'planner-budget-error',
                  )}
                />
              </div>
              <p className="field__hint" id="planner-budget-hint">
                只可輸入數字，例如 800。
              </p>
              {errors.budget && (
                <p className="field__error" id="planner-budget-error" role="alert">
                  {errors.budget}
                </p>
              )}
            </div>

            {/* 5. 旅遊模式 */}
            <div className="field field--full">
              <label className="field__label" htmlFor="planner-travel-mode">
                旅遊模式
              </label>
              <div className="select-wrap">
                <select
                  id="planner-travel-mode"
                  className="field__control"
                  value={values.travelMode}
                  onChange={(event) => update('travelMode', event.target.value)}
                  aria-invalid={Boolean(errors.travelMode)}
                  aria-describedby={ariaDescribedBy(
                    errors.travelMode && 'planner-travel-mode-error',
                  )}
                >
                  <option value="" disabled>
                    請選擇旅遊模式
                  </option>
                  {TRAVEL_MODES.map((mode) => (
                    <option key={mode.id} value={mode.id}>
                      {mode.label}
                    </option>
                  ))}
                </select>
                <span className="select-wrap__chevron" aria-hidden="true" />
              </div>
              {errors.travelMode && (
                <p
                  className="field__error"
                  id="planner-travel-mode-error"
                  role="alert"
                >
                  {errors.travelMode}
                </p>
              )}
            </div>
          </div>

          <button type="submit" className="button button--primary planner__submit">
            出發！
            <span aria-hidden="true">→</span>
          </button>

          <p className="planner__footnote">
            現階段只提供香港；推薦結果為靜態示例，不會呼叫任何外部 API。
          </p>
        </form>
      </div>
    </section>
  )
}
