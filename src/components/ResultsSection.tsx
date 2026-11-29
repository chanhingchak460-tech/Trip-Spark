import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import sampleTripsJson from '../data/sampleTrips.json'
import { formatDateZh, formatHkd } from '../lib/planner'
import type { PlannerRequest, SampleTrip } from '../lib/planner'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useReveal } from '../hooks/useReveal'
import './ResultsSection.css'

const SAMPLE_TRIPS = sampleTripsJson as SampleTrip[]

interface ResultsSectionProps {
  request: PlannerRequest | null
}

export function ResultsSection({ request }: ResultsSectionProps) {
  const revealRef = useReveal<HTMLElement>([request])
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const reducedMotion = usePrefersReducedMotion()

  /* 成功提交後：捲到結果區並把焦點移到標題，方便鍵盤與讀屏使用者。 */
  useEffect(() => {
    if (!request) return

    const frame = window.requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true })
      document.getElementById('results')?.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start',
      })
    })

    return () => window.cancelAnimationFrame(frame)
  }, [request, reducedMotion])

  return (
    <section
      ref={revealRef}
      id="results"
      className="results section"
      aria-labelledby="results-title"
    >
      <div className="container">
        <div className="section-head results__head" data-reveal>
          <p className="section-eyebrow">推薦結果</p>
          <h2
            ref={headingRef}
            className="section-title results__title"
            id="results-title"
            tabIndex={-1}
          >
            你的香港行程起點
          </h2>
          <p className="section-lead">
            這是靜態示例，用來展示日後推薦引擎的呈現方式。
          </p>
        </div>

        {!request ? (
          <div className="results__guide" data-reveal>
            <span className="results__guide-mark" aria-hidden="true">
              ✦
            </span>
            <div>
              <p className="results__guide-title">填好資料後按「出發！」</p>
              <p className="results__guide-text">
                這裡會顯示本次輸入摘要與 3 張香港示例推薦卡。現階段為靜態佔位，不會呼叫任何外部 API，亦不消耗 token。
              </p>
            </div>
          </div>
        ) : (
          <div className="results__content">
            <div className="results__summary" data-reveal>
              <p className="results__summary-title">本次輸入摘要</p>
              <dl className="summary-grid">
                <div>
                  <dt>國家</dt>
                  <dd>{request.countryName}</dd>
                </div>
                <div>
                  <dt>城市</dt>
                  <dd>{request.city || '全香港'}</dd>
                </div>
                <div>
                  <dt>人數</dt>
                  <dd>{request.travelers} 人</dd>
                </div>
                <div>
                  <dt>旅遊模式</dt>
                  <dd>{request.travelModeLabel}</dd>
                </div>
                <div className="summary-grid__wide">
                  <dt>日期</dt>
                  <dd>
                    {formatDateZh(request.startDate)} — {formatDateZh(request.endDate)}
                  </dd>
                </div>
                <div>
                  <dt>同行需要</dt>
                  <dd>
                    {request.needsSupport
                      ? '有（幼童／長者／行動不便者）'
                      : '無'}
                  </dd>
                </div>
                <div>
                  <dt>每人每日預算</dt>
                  <dd>{formatHkd(request.budget)}</dd>
                </div>
              </dl>
            </div>

            <div className="results__cards-head" data-reveal>
              <h3>3 個香港示例行程</h3>
              <p>全部標示「示例資料」，不代表即時推薦結果。</p>
            </div>

            <ul className="trip-cards">
              {SAMPLE_TRIPS.map((trip, index) => (
                <li
                  key={trip.id}
                  className="trip-card"
                  data-reveal
                  style={{ '--reveal-delay': `${index * 90}ms` } as CSSProperties}
                >
                  <div className="trip-card__top">
                    <span className="trip-card__badge">示例資料</span>
                    <span className="trip-card__area">{trip.area}</span>
                  </div>
                  <h4 className="trip-card__title">{trip.title}</h4>
                  <p className="trip-card__summary">{trip.summary}</p>

                  <ul className="trip-card__meta">
                    <li>
                      <span>行程長度</span>
                      <strong>{trip.duration}</strong>
                    </li>
                    <li>
                      <span>節奏</span>
                      <strong>{trip.pace}</strong>
                    </li>
                    <li>
                      <span>預算估算</span>
                      <strong>{formatHkd(trip.estimatedBudgetHkd)}／人</strong>
                    </li>
                  </ul>

                  <ul className="trip-card__tags" aria-label="行程標籤">
                    {trip.tags.map((tag) => (
                      <li key={tag}>{tag}</li>
                    ))}
                  </ul>

                  <p className="trip-card__highlights">
                    路線亮點：{trip.highlights.join('、')}
                  </p>
                </li>
              ))}
            </ul>

            <p className="results__disclaimer" data-reveal>
              推薦引擎將於後續版本接入；現階段為靜態佔位，不會呼叫任何外部 API，亦不消耗 token。
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
