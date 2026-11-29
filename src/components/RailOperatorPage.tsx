import { useEffect } from 'react'
import type { RailOperator } from '../lib/catalog'
import './RailOperatorPage.css'

const BASE_TITLE = '旅朋友 TRIP SPARK｜香港行程規劃'

interface RailOperatorPageProps {
  operator?: RailOperator
}

/**
 * 鐵路營運商路線圖內頁（以 hash 路由 `#/rail/<operator_id>` 呈現）。
 * 圖片存於 public/rail/，於建置時一併部署；不使用任何 runtime API。
 */
export function RailOperatorPage({ operator }: RailOperatorPageProps) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
    document.title = operator
      ? `${operator.operator_name_zh}路線圖｜旅朋友 TRIP SPARK`
      : BASE_TITLE
    return () => {
      document.title = BASE_TITLE
    }
  }, [operator])

  if (!operator) {
    return (
      <section className="rail-page">
        <div className="container rail-page__inner">
          <a className="rail-page__back" href="./">
            ← 返回首頁
          </a>
          <h1 className="rail-page__title">找不到這個營運商</h1>
          <p className="rail-page__lead">
            請由導航「鐵路路線圖」重新選擇營運商。
          </p>
        </div>
      </section>
    )
  }

  const imageMaps = operator.maps.filter((map) => map.image)
  const linkMaps = operator.maps.filter((map) => !map.image)

  return (
    <article className="rail-page">
      <div className="container rail-page__inner">
        <a className="rail-page__back" href="./">
          ← 返回首頁
        </a>

        <p className="section-eyebrow">鐵路路線圖</p>
        <h1 className="rail-page__title">{operator.operator_name_zh}</h1>
        <p className="rail-page__meta">
          {operator.operator_name_en} · {operator.operator_type}
        </p>
        <p className="rail-page__lead">{operator.coverage_note}</p>

        {imageMaps.map((map) => {
          const image = map.image!
          const src = `${import.meta.env.BASE_URL}${image.src}`

          return (
            <figure className="rail-figure" key={map.map_id}>
              <img
                className="rail-figure__image"
                src={src}
                width={image.width}
                height={image.height}
                alt={image.alt}
                loading="lazy"
                decoding="async"
              />
              <figcaption className="rail-figure__caption">
                <p className="rail-figure__name">{map.map_name_zh}</p>
                <p className="rail-figure__source">
                  來源：
                  <a
                    href={map.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {map.source_name}
                  </a>
                </p>
                <p className="rail-figure__url">
                  <a
                    href={map.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {map.source_url}
                  </a>
                </p>
                <p className="rail-figure__license">{image.license_note}</p>
                <p className="rail-figure__actions">
                  <a href={src} target="_blank" rel="noopener noreferrer">
                    開啟原圖 ↗
                  </a>
                  {map.map_url !== map.source_url && (
                    <a
                      href={map.map_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      官方原始檔 ↗
                    </a>
                  )}
                  <span>
                    {image.width} × {image.height} px
                  </span>
                </p>
              </figcaption>
            </figure>
          )
        })}

        {linkMaps.length > 0 && (
          <section
            className="rail-page__links"
            aria-labelledby="rail-links-title"
          >
            <h2 id="rail-links-title">其他官方資源</h2>
            <ul>
              {linkMaps.map((map) => (
                <li key={map.map_id}>
                  <a
                    href={map.map_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {map.map_name_zh} ↗
                  </a>
                  <span className="rail-page__source"> — {map.source_name}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  )
}
