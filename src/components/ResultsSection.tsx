import { useEffect, useMemo, useState } from 'react'
import {
  HK_CONTENT_METADATA,
  HK_EVENTS,
  HK_TRANSIT_RULES,
} from '../data/hk'
import { ALL_ATTRACTIONS, ALL_RESTAURANTS } from '../data/places'
import { formatHkd } from '../lib/planner'
import { generateItinerary, shouldShowDayTabs } from '../lib/itinerary'
import type { ItineraryEvent, ItineraryDay } from '../lib/itinerary'
import type { PlannerRequest } from '../lib/planner'
import './ResultsSection.css'

interface ResultsSectionProps {
  request: PlannerRequest | null
}

const EVENT_LABEL: Record<ItineraryEvent['type'], string> = {
  attraction: '景點',
  restaurant: '餐廳',
  transit: '交通',
  festival: '節慶活動',
}

function formatShortDate(iso: string): string {
  const [, month, day] = iso.split('-')
  return `${Number(month)}/${Number(day)}`
}

function groupStops(day: ItineraryDay): Array<{
  stop: ItineraryEvent
  transit: ItineraryEvent | null
}> {
  const groups: Array<{ stop: ItineraryEvent; transit: ItineraryEvent | null }> = []
  let current: { stop: ItineraryEvent; transit: ItineraryEvent | null } | null = null

  for (const event of day.events) {
    if (event.type === 'transit') {
      if (current) current.transit = event
      continue
    }
    current = { stop: event, transit: null }
    groups.push(current)
  }
  return groups
}

export function ResultsSection({ request }: ResultsSectionProps) {
  const [activeDay, setActiveDay] = useState(0)

  useEffect(() => {
    setActiveDay(0)
  }, [request])

  const itinerary = useMemo(() => {
    if (!request) return null
    return generateItinerary(
      request,
      { attractions: ALL_ATTRACTIONS, restaurants: ALL_RESTAURANTS },
      { events: HK_EVENTS, transitRules: HK_TRANSIT_RULES },
    )
  }, [request])

  if (!request || !itinerary) {
    return (
      <section className="results section" id="results" aria-labelledby="results-title">
        <div className="container">
          <div className="results__guide">
            <span className="results__guide-mark" aria-hidden="true">
              ✦
            </span>
            <div>
              <h2 className="results__guide-title" id="results-title">
                填好資料後按「出發！」
              </h2>
              <p className="results__guide-text">
                這裡會按你輸入的日期、人數、預算、旅遊模式與同行需要，用本地靜態資料排出每日
                09:00–21:00 的行程時間軸；不呼叫任何 API，亦不消耗 token。
              </p>
            </div>
          </div>
        </div>
      </section>
    )
  }

  const days = itinerary.days
  const currentDay = days[Math.min(activeDay, days.length - 1)]
  const showTabs = shouldShowDayTabs(days)
  const summary = itinerary.input_summary

  return (
    <section className="results section" id="results" aria-labelledby="results-title">
      <div className="container">
        <div className="results__head">
          <div>
            <p className="section-eyebrow">行程建議</p>
            <h2 className="results__title" id="results-title">
              {summary.city} · {days.length} 天行程
            </h2>
          </div>
          <p className="results__badge">靜態規則 · 零 token</p>
        </div>

        <dl className="trip-summary" aria-label="你的輸入摘要">
          <div>
            <dt>國家／城市</dt>
            <dd>
              {summary.country} · {summary.city}
            </dd>
          </div>
          <div>
            <dt>日期</dt>
            <dd>
              {summary.start_date} 至 {summary.end_date}
            </dd>
          </div>
          <div>
            <dt>人數</dt>
            <dd>{summary.pax} 人</dd>
          </div>
          <div>
            <dt>每人每日預算</dt>
            <dd>{formatHkd(summary.budget_per_person_per_day_hkd)}</dd>
          </div>
          <div>
            <dt>旅遊模式</dt>
            <dd>{summary.travel_mode}</dd>
          </div>
          <div>
            <dt>同行需要</dt>
            <dd>{summary.has_child_elderly_or_mobility_need ? '有（幼童／長者／行動不便者）' : '無'}</dd>
          </div>
        </dl>

        {itinerary.notice && (
          <p className="itinerary-notice" role="status">
            {itinerary.notice}
          </p>
        )}

        {showTabs && (
          <div className="itinerary-tabs" role="tablist" aria-label="分日行程">
            {days.map((day, index) => (
              <button
                key={day.date}
                type="button"
                role="tab"
                id={`day-tab-${index}`}
                aria-selected={index === activeDay}
                aria-controls={`day-panel-${index}`}
                className={`itinerary-tab${index === activeDay ? ' is-active' : ''}`}
                onClick={() => setActiveDay(index)}
              >
                <span className="itinerary-tab__label">{day.day_label}</span>
                <span className="itinerary-tab__date">({formatShortDate(day.date)})</span>
              </button>
            ))}
          </div>
        )}

        <div
          className="itinerary-day"
          role="tabpanel"
          id={`day-panel-${activeDay}`}
          aria-labelledby={showTabs ? `day-tab-${activeDay}` : undefined}
        >
          <div className="itinerary-day__head">
            <h3>
              {currentDay.day_label}
              <span className="itinerary-day__date">（{formatShortDate(currentDay.date)}）</span>
            </h3>
            <p className="itinerary-day__meta">
              09:00 出發 · 21:00 結束 · {currentDay.stop_count} 個停留點
            </p>
          </div>

          {currentDay.day_notes.length > 0 && (
            <ul className="itinerary-notes" aria-label="當日備註">
              {currentDay.day_notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}

          <ol className="itinerary-list">
            {groupStops(currentDay).map((group) => {
              const { stop, transit } = group
              return (
                <li className="itinerary-stop" key={stop.event_id}>
                  <div className="itinerary-stop__time">
                    <span>{stop.start_time}</span>
                    <span aria-hidden="true">–</span>
                    <span>{stop.end_time}</span>
                  </div>

                  <article className="itinerary-card">
                    <div className="itinerary-card__head">
                      <span className={`itinerary-card__type type-${stop.type}`}>
                        {EVENT_LABEL[stop.type]}
                      </span>
                      <h4 className="itinerary-card__name">{stop.name_zh}</h4>
                    </div>

                    {stop.note && <p className="itinerary-card__note">{stop.note}</p>}

                    {transit && (
                      <div className="transit-box">
                        <p className="transit-box__head">
                          <span className="transit-box__mode">{transit.mode}</span>
                          <span>{transit.duration_minutes} 分鐘</span>
                          {transit.distance_m !== null && (
                            <span>約 {transit.distance_m} 米</span>
                          )}
                          <span className="transit-box__tag">
                            {transit.is_estimated ? '靜態估算' : '靜態建議'}
                          </span>
                        </p>
                        <p className="transit-box__route">
                          前往下一站：{transit.route_summary}
                        </p>
                        <p className="transit-box__meta">未包含班次、等車與票價。</p>
                      </div>
                    )}
                  </article>
                </li>
              )
            })}
          </ol>
        </div>

        <p className="results__footnote">
          行程由本地靜態資料與規則生成，只供參考；節慶與交通時間或有變動，出發前請以官方公布為準。
          {HK_CONTENT_METADATA.last_updated && ` 資料更新：${HK_CONTENT_METADATA.last_updated}。`}
        </p>
      </div>
    </section>
  )
}
