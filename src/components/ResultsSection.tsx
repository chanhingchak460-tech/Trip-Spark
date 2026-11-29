import { useEffect, useMemo, useRef } from 'react'
import type { CSSProperties } from 'react'
import { HK_ATTRACTIONS, HK_CONTENT_METADATA, HK_RESTAURANTS } from '../data/hk'
import { accessibilitySummary, formatDuration, formatPriceRange } from '../lib/catalog'
import type { Attraction, Restaurant } from '../lib/catalog'
import { formatDateZh, formatHkd } from '../lib/planner'
import type { PlannerRequest } from '../lib/planner'
import { recommendFor, hasKnownArea } from '../lib/recommend'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useReveal } from '../hooks/useReveal'
import './ResultsSection.css'

const RECOMMENDATION_LIMIT = 6

interface ResultsSectionProps {
  request: PlannerRequest | null
}

function revealDelay(index: number): CSSProperties {
  return { '--reveal-delay': `${index * 90}ms` } as CSSProperties
}

function AttractionCard({
  item,
  reason,
  index,
}: {
  item: Attraction
  reason: string
  index: number
}) {
  return (
    <li
      className="rec-card rec-card--attraction"
      data-reveal
      style={revealDelay(index)}
    >
      <div className="rec-card__top">
        <span className="rec-card__badge">景點</span>
        <span className="rec-card__area">{item.area}</span>
      </div>

      <h4 className="rec-card__title">{item.name_zh}</h4>
      <p className="rec-card__name-en">{item.name_en}</p>
      <p className="rec-card__summary">{item.description_short}</p>
      <p className="rec-card__reason">✦ {reason}</p>

      <ul className="rec-card__meta">
        <li>
          <span>類別</span>
          <strong>{item.category}</strong>
        </li>
        <li>
          <span>建議停留</span>
          <strong>{formatDuration(item.recommended_duration_minutes)}</strong>
        </li>
        <li>
          <span>價格</span>
          <strong>{item.price_level}</strong>
        </li>
        <li>
          <span>無障礙</span>
          <strong>{accessibilitySummary(item.accessibility)}</strong>
        </li>
      </ul>

      {item.accessibility.note && (
        <p className="rec-card__note">{item.accessibility.note}</p>
      )}

      <ul className="rec-card__tags" aria-label={`${item.name_zh}標籤`}>
        {item.tags.map((tag) => (
          <li key={tag}>{tag}</li>
        ))}
      </ul>

      <p className="rec-card__hours">開放時間：{item.opening_hours_note}</p>

      {item.official_url && (
        <a
          className="rec-card__link"
          href={item.official_url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${item.name_zh}官方網站（新分頁）`}
        >
          官方網站 <span aria-hidden="true">↗</span>
        </a>
      )}
    </li>
  )
}

function RestaurantCard({
  item,
  reason,
  index,
}: {
  item: Restaurant
  reason: string
  index: number
}) {
  return (
    <li
      className="rec-card rec-card--restaurant"
      data-reveal
      style={revealDelay(index)}
    >
      <div className="rec-card__top">
        <span className="rec-card__badge">餐廳</span>
        <span className="rec-card__area">{item.area}</span>
      </div>

      <h4 className="rec-card__title">{item.name_zh}</h4>
      <p className="rec-card__name-en">{item.name_en}</p>
      <p className="rec-card__summary">{item.description_short}</p>
      <p className="rec-card__reason">✦ {reason}</p>

      <ul className="rec-card__meta">
        <li>
          <span>菜式</span>
          <strong>{item.cuisine.join('、')}</strong>
        </li>
        <li>
          <span>人均</span>
          <strong>{formatPriceRange(item.price_range_hkd)}</strong>
        </li>
        <li>
          <span>餐段</span>
          <strong>{item.meal_types.join('、')}</strong>
        </li>
        <li>
          <span>飲食選項</span>
          <strong>
            {item.dietary_options.length > 0
              ? item.dietary_options.join('、')
              : '未提供'}
          </strong>
        </li>
        <li>
          <span>訂位</span>
          <strong>
            {item.reservation_required === true
              ? '建議訂位'
              : item.reservation_required === false
                ? '一般毋須訂位'
                : '未確認'}
          </strong>
        </li>
        <li>
          <span>無障礙</span>
          <strong>{accessibilitySummary(item.accessibility)}</strong>
        </li>
      </ul>

      {item.accessibility.note && (
        <p className="rec-card__note">{item.accessibility.note}</p>
      )}

      <ul className="rec-card__tags" aria-label={`${item.name_zh}標籤`}>
        {item.tags.map((tag) => (
          <li key={tag}>{tag}</li>
        ))}
      </ul>

      <p className="rec-card__hours">營業時間：{item.opening_hours_note}</p>

      {item.official_url && (
        <a
          className="rec-card__link"
          href={item.official_url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${item.name_zh}官方網站（新分頁）`}
        >
          官方網站 <span aria-hidden="true">↗</span>
        </a>
      )}
    </li>
  )
}

export function ResultsSection({ request }: ResultsSectionProps) {
  const revealRef = useReveal<HTMLElement>([request])
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const reducedMotion = usePrefersReducedMotion()

  const recommendations = useMemo(
    () =>
      request
        ? recommendFor(
            request,
            { attractions: HK_ATTRACTIONS, restaurants: HK_RESTAURANTS },
            RECOMMENDATION_LIMIT,
          )
        : [],
    [request],
  )

  /* 輸入的區域未收錄或留空時，如實說明目前顯示的是全港精選。 */
  const areaNote = useMemo(() => {
    if (!request) return null
    const city = request.city.trim()
    const catalogue = { attractions: HK_ATTRACTIONS, restaurants: HK_RESTAURANTS }
    if (hasKnownArea(city, catalogue)) return null
    return city
      ? `暫未收錄「${city}」的資料，先顯示全港精選。`
      : '未指定區域，顯示全港精選。'
  }, [request])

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
            從本地靜態景點與餐廳資料中，按你揀選的區域、旅遊模式與同行需要排序。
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
                這裡會顯示本次輸入摘要與香港景點、餐廳推薦卡。推薦內容全部來自本地靜態
                JSON，不呼叫任何外部 API，亦不消耗 token。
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
              <h3>{recommendations.length} 個香港景點與餐廳推薦</h3>
              <p>按區域、旅遊模式與同行需要排序；內容為靜態資料。</p>
            </div>

            {areaNote && (
              <p className="results__note" data-reveal>
                {areaNote}
              </p>
            )}

            <ul className="rec-cards">
              {recommendations.map((recommendation, index) =>
                recommendation.kind === 'attraction' ? (
                  <AttractionCard
                    key={recommendation.data.id}
                    item={recommendation.data}
                    reason={recommendation.reason}
                    index={index}
                  />
                ) : (
                  <RestaurantCard
                    key={recommendation.data.id}
                    item={recommendation.data}
                    reason={recommendation.reason}
                    index={index}
                  />
                ),
              )}
            </ul>

            <p className="results__disclaimer" data-reveal>
              資料最後核實 {HK_CONTENT_METADATA.last_updated}，全部來自本地靜態
              JSON（景點、餐廳、鐵路路線圖分開維護）。推薦過程只在前端排序，不呼叫任何
              外部 API，亦不消耗 token；出發前請向官方來源確認最新資訊。
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
