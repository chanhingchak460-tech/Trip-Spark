import { useCallback, useEffect, useRef, useState } from 'react'
import type { FocusEvent, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ADVICE_ITEMS, BRAND, NAV_ITEMS } from '../data/options'
import { RAIL_COUNTRIES } from '../data/rail'
import type { ComprehensiveMap, RailMap, RailOperator } from '../lib/catalog'
import { scrollToId } from '../lib/planner'
import { MapPreviewModal } from './MapPreviewModal'
import type { MapPreviewData } from './MapPreviewModal'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import './SiteHeader.css'

type MenuKey = 'advice' | 'railway'

const PANEL_IDS: Record<MenuKey, string> = {
  advice: 'advice-panel',
  railway: 'railway-panel',
}

function railMapHref(map: { map_url: string }): string {
  if (/^https?:\/\//.test(map.map_url)) return map.map_url
  return `${import.meta.env.BASE_URL}${map.map_url}`
}

function toMapPreview(map: RailMap): MapPreviewData {
  const localImage = map.image?.src
    ? `${import.meta.env.BASE_URL}${map.image.src}`
    : null
  return {
    id: map.map_id,
    name: map.map_name_zh,
    type: map.map_type,
    displayUrl: localImage ?? railMapHref(map),
    openUrl: railMapHref(map),
    sourceName: map.source_name,
    sourceUrl: map.source_url,
    note: map.notes || undefined,
  }
}

function RailMapCard({
  map,
  onPreview,
}: {
  map: RailMap
  onPreview: (data: MapPreviewData) => void
}) {
  return (
    <li className="rail-map">
      <button
        type="button"
        className="rail-map__button"
        onClick={() => onPreview(toMapPreview(map))}
        aria-haspopup="dialog"
      >
        <span className="rail-map__head">
          <span className={`rail-map__type rail-map__type--${map.map_type}`}>
            {map.map_type === 'pdf' ? 'PDF' : map.map_type === 'image' ? '圖片' : '互動'}
          </span>
          <span className="rail-map__source">{map.source_name}</span>
        </span>
        <span className="rail-map__title">{map.map_name_zh}</span>
        <span className="rail-map__open">預覽路線圖 ↗</span>
      </button>
    </li>
  )
}

function toComprehensivePreview(
  map: ComprehensiveMap,
  regionName: string,
): MapPreviewData {
  return {
    id: `comprehensive_${regionName}`,
    name: `${regionName}綜合路線圖`,
    type: map.map_type,
    displayUrl: railMapHref(map),
    openUrl: railMapHref(map),
    sourceName: map.source_name,
    note: map.notes || undefined,
  }
}

function ComprehensiveMapCard({
  map,
  regionName,
  onPreview,
}: {
  map: ComprehensiveMap
  regionName: string
  onPreview: (data: MapPreviewData) => void
}) {
  return (
    <div className="rail-map rail-map--comprehensive">
      <button
        type="button"
        className="rail-map__button"
        onClick={() => onPreview(toComprehensivePreview(map, regionName))}
        aria-haspopup="dialog"
      >
        <span className="rail-map__head">
          <span className="rail-map__type rail-map__type--image">綜合圖</span>
          <span className="rail-map__source">{map.source_name}</span>
        </span>
        <span className="rail-map__title">{regionName}綜合路線圖</span>
        {map.notes && <span className="rail-map__note">{map.notes}</span>}
        <span className="rail-map__open">預覽綜合圖 ↗</span>
      </button>
    </div>
  )
}

export function SiteHeader() {
  const reducedMotion = usePrefersReducedMotion()
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [expandedCountries, setExpandedCountries] = useState<Set<string>>(() => {
    try {
      const raw = window.sessionStorage.getItem('rail-open-countries')
      if (raw) return new Set(JSON.parse(raw) as string[])
    } catch {
      /* 無法讀取 sessionStorage 時使用預設 */
    }
    return new Set(['hk'])
  })
  const [expandedRegions, setExpandedRegions] = useState<Set<string>>(new Set())
  const [expandedOperators, setExpandedOperators] = useState<Set<string>>(new Set())
  const [previewMap, setPreviewMap] = useState<MapPreviewData | null>(null)

  const headerRef = useRef<HTMLElement | null>(null)
  const triggerRefs = useRef<Record<MenuKey, HTMLButtonElement | null>>({
    advice: null,
    railway: null,
  })
  const toastTimerRef = useRef<number | null>(null)

  /* 導航高度供手機版下拉面板定位（固定在 header 下方，避免溢出）。 */
  useEffect(() => {
    const header = headerRef.current
    if (!header) return

    const updateHeaderHeight = () => {
      document.documentElement.style.setProperty('--header-h', `${header.offsetHeight}px`)
    }

    updateHeaderHeight()
    window.addEventListener('resize', updateHeaderHeight)

    let observer: ResizeObserver | null = null
    if ('ResizeObserver' in window) {
      observer = new ResizeObserver(updateHeaderHeight)
      observer.observe(header)
    }

    return () => {
      window.removeEventListener('resize', updateHeaderHeight)
      observer?.disconnect()
    }
  }, [])

  /* 滾動後加背景模糊與陰影，只在跨過門檻時更新 state。 */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
      toastTimerRef.current = null
    }, 2400)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        'rail-open-countries',
        JSON.stringify([...expandedCountries]),
      )
    } catch {
      /* 私密模式可能停用 sessionStorage */
    }
  }, [expandedCountries])

  /* Esc 收起並把焦點交回母按鈕；點擊導航外部亦收起。 */
  useEffect(() => {
    if (!openMenu) return
    const activeMenu = openMenu

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Node && headerRef.current?.contains(target)) return
      setOpenMenu(null)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpenMenu(null)
      triggerRefs.current[activeMenu]?.focus()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openMenu])

  const openMenuByKey = (key: MenuKey) => {
    setOpenMenu(key)
  }

  const toggleMenu = (key: MenuKey) => {
    if (openMenu === key) {
      setOpenMenu(null)
      return
    }
    openMenuByKey(key)
  }

  const focusFirstPanelButton = (panelId: string) => {
    window.requestAnimationFrame(() => {
      document
        .getElementById(panelId)
        ?.querySelector<HTMLButtonElement>('button:not([disabled])')
        ?.focus()
    })
  }

  const handleTriggerKeyDown =
    (key: MenuKey) => (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== 'ArrowDown') return
      event.preventDefault()
      if (openMenu !== key) openMenuByKey(key)
      focusFirstPanelButton(PANEL_IDS[key])
    }

  const handleNavBlur = (event: FocusEvent<HTMLElement>) => {
    const next = event.relatedTarget
    if (next instanceof Node && headerRef.current?.contains(next)) return
    setOpenMenu(null)
  }

  const goToPlanner = () => {
    setOpenMenu(null)
    if (window.location.hash.startsWith('#/rail/')) {
      window.location.hash = '#/'
      window.setTimeout(() => scrollToId('planner', reducedMotion), 80)
      return
    }
    scrollToId('planner', reducedMotion)
  }

  const renderAdvicePanel = () => (
    <div
      id={PANEL_IDS.advice}
      className="nav-panel"
      role="group"
      aria-labelledby="advice-panel-title"
    >
      <div className="nav-panel__head">
        <p className="nav-panel__title" id="advice-panel-title">
          旅遊建議
        </p>
        <p className="nav-panel__hint">現階段只作展示</p>
      </div>
      <ul className="nav-panel__list">
        {ADVICE_ITEMS.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="nav-panel__item"
              onClick={() => showToast(`「${item.label}」內容準備中`)}
            >
              <span>{item.label}</span>
              <span className="nav-panel__pill">準備中</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )

  const toggleCountry = (countryId: string) => {
    setExpandedCountries((previous) => {
      const next = new Set(previous)
      if (next.has(countryId)) next.delete(countryId)
      else next.add(countryId)
      return next
    })
  }

  const toggleRegion = (regionKey: string) => {
    setExpandedRegions((previous) => {
      const next = new Set(previous)
      if (next.has(regionKey)) next.delete(regionKey)
      else next.add(regionKey)
      return next
    })
  }

  const toggleOperator = (operatorKey: string) => {
    setExpandedOperators((previous) => {
      const next = new Set(previous)
      if (next.has(operatorKey)) next.delete(operatorKey)
      else next.add(operatorKey)
      return next
    })
  }

  const renderOperatorList = (
    countryId: string,
    regionId: string,
    operators: RailOperator[],
    onPreview: (data: MapPreviewData) => void,
  ) => (
    <ul className="rail-list">
      {operators.map((operator) => {
        const operatorKey = `${countryId}:${regionId}:${operator.operator_id}`
        const isOpen = expandedOperators.has(operatorKey)
        const panelId = `rail-maps-${operatorKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`
        return (
          <li key={operatorKey} className="rail-list__item">
            <button
              type="button"
              className="rail-toggle"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={(event) => {
                event.stopPropagation()
                toggleOperator(operatorKey)
              }}
            >
              <span className="rail-toggle__label">
                {operator.operator_name_zh}
                <span className="rail-toggle__type">{operator.operator_type}</span>
              </span>
              <span className="rail-toggle__mark" aria-hidden="true">
                {isOpen ? '−' : '+'}
              </span>
            </button>

            {isOpen && (
              <div className="rail-body" id={panelId}>
                <p className="rail-body__coverage">{operator.coverage_note}</p>
                {operator.maps.length > 0 ? (
                  <ul className="rail-maps">
                    {operator.maps.map((map) => (
                      <RailMapCard
                        key={map.map_id}
                        map={map}
                        onPreview={onPreview}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="rail-body__empty">暫無路線圖檔案</p>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )

  const renderRailwayPanel = () => (
    <div
      id={PANEL_IDS.railway}
      className="nav-panel nav-panel--railway"
      role="group"
      aria-labelledby="railway-panel-title"
    >
      <div className="nav-panel__head">
        <p className="nav-panel__title" id="railway-panel-title">
          鐵路路線圖
        </p>
        <p className="nav-panel__hint">國家 → 地區 → 營運商 → 路線圖</p>
      </div>

      {RAIL_COUNTRIES.map((country) => {
        const countryOpen = expandedCountries.has(country.country_id)
        const isHongKong = country.country_id === 'hk'
        return (
          <section className="rail-country" key={country.country_id}>
            <div className="rail-country__head">
              <span className="rail-country__name">{country.country_name_zh}</span>
              <span className="rail-country__count">
                {isHongKong
                  ? `${country.regions[0].operators.length} 個營運商`
                  : `${country.regions.length} 個地區`}
              </span>
              <button
                type="button"
                className="rail-country__toggle"
                aria-expanded={countryOpen}
                aria-controls={`rail-country-${country.country_id}`}
                aria-label={`${countryOpen ? '收起' : '展開'}${country.country_name_zh}`}
                onClick={(event) => {
                  event.stopPropagation()
                  toggleCountry(country.country_id)
                }}
              >
                <span aria-hidden="true">{countryOpen ? '▲' : '▼'}</span>
              </button>
            </div>

            {countryOpen && (
              <div className="rail-country__body" id={`rail-country-${country.country_id}`}>
                {isHongKong ? (
                  renderOperatorList(
                    country.country_id,
                    country.regions[0].region_id,
                    country.regions[0].operators,
                    setPreviewMap,
                  )
                ) : (
                  <ul className="rail-region-list">
                    {country.regions.map((region) => {
                      const regionKey = `${country.country_id}:${region.region_id}`
                      const regionOpen = expandedRegions.has(regionKey)
                      return (
                        <li key={regionKey} className="rail-region">
                          <button
                            type="button"
                            className="rail-region__toggle"
                            aria-expanded={regionOpen}
                            aria-controls={`rail-region-${region.region_id}`}
                            onClick={(event) => {
                              event.stopPropagation()
                              toggleRegion(regionKey)
                            }}
                          >
                            <span className="rail-region__name">{region.region_name_zh}</span>
                            <span className="rail-region__count">
                              {region.operators.length} 個營運商
                            </span>
                            <span className="rail-region__mark" aria-hidden="true">
                              {regionOpen ? '−' : '+'}
                            </span>
                          </button>

                          {regionOpen && (
                            <div
                              className="rail-region__body"
                              id={`rail-region-${region.region_id}`}
                            >
                              {region.nearby_areas && region.nearby_areas.length > 0 && (
                                <p className="rail-region__nearby">
                                  近郊：{region.nearby_areas.join('、')}
                                </p>
                              )}
                              {region.comprehensive_map && (
                                <ComprehensiveMapCard
                                  map={region.comprehensive_map}
                                  regionName={region.region_name_zh}
                                  onPreview={setPreviewMap}
                                />
                              )}
                              {renderOperatorList(
                                country.country_id,
                                region.region_id,
                                region.operators,
                                setPreviewMap,
                              )}
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )

  return (
    <>
      <header
        ref={headerRef}
        className={`site-header${scrolled ? ' is-scrolled' : ''}`}
      >
        <div className="site-header__inner container">
          <a
            className="site-header__brand"
            href="./"
            aria-label={`${BRAND.fullName} — 回到首頁`}
          >
            <span className="site-header__brand-cn">{BRAND.name}</span>
            <span className="site-header__brand-en">{BRAND.english}</span>
          </a>

          <nav className="main-nav" aria-label="主選單" onBlur={handleNavBlur}>
            <ul className="main-nav__list">
              {NAV_ITEMS.map((item) => {
                if (item.key === 'planner') {
                  return (
                    <li key={item.key} className="main-nav__item">
                      <button
                        type="button"
                        className="main-nav__button main-nav__button--active"
                        aria-current="page"
                        onClick={goToPlanner}
                      >
                        {item.label}
                      </button>
                    </li>
                  )
                }

                if (item.key === 'advice' || item.key === 'railway') {
                  const menuKey = item.key
                  const isOpen = openMenu === menuKey

                  return (
                    <li key={menuKey} className="main-nav__item">
                      <button
                        ref={(node) => {
                          triggerRefs.current[menuKey] = node
                        }}
                        type="button"
                        className={`main-nav__button${isOpen ? ' is-open' : ''}`}
                        aria-expanded={isOpen}
                        aria-controls={PANEL_IDS[menuKey]}
                        onClick={() => toggleMenu(menuKey)}
                        onKeyDown={handleTriggerKeyDown(menuKey)}
                      >
                        {item.label}
                        <span className="main-nav__chev" aria-hidden="true" />
                      </button>

                      {isOpen &&
                        (menuKey === 'advice'
                          ? renderAdvicePanel()
                          : renderRailwayPanel())}
                    </li>
                  )
                }

                /* 關於我們：現階段刻意不設任何行為。 */
                return (
                  <li key={item.key} className="main-nav__item">
                    <button
                      type="button"
                      className="main-nav__button"
                      onClick={() => setOpenMenu(null)}
                    >
                      {item.label}
                    </button>
                  </li>
                )
              })}
            </ul>
          </nav>
        </div>
      </header>

      <div
        className={`toast${toast ? ' is-visible' : ''}`}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {toast ?? ''}
      </div>

      <MapPreviewModal data={previewMap} onClose={() => setPreviewMap(null)} />
    </>
  )
}
