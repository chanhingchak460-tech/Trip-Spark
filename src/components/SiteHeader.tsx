import { useCallback, useEffect, useRef, useState } from 'react'
import type { FocusEvent, KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  ADVICE_ITEMS,
  BRAND,
  NAV_ITEMS,
  RAILWAY_NETWORKS,
} from '../data/options'
import { scrollToId } from '../lib/planner'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import './SiteHeader.css'

type MenuKey = 'advice' | 'railway'

const PANEL_IDS: Record<MenuKey, string> = {
  advice: 'advice-panel',
  railway: 'railway-panel',
}

export function SiteHeader() {
  const reducedMotion = usePrefersReducedMotion()
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [railCountryId, setRailCountryId] = useState<string | null>('hk')
  const [railRegionId, setRailRegionId] = useState<string | null>(null)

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
    if (key === 'railway') {
      setRailCountryId('hk')
      setRailRegionId(null)
    }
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
        <p className="nav-panel__hint">國家 → 地區 → 營運商</p>
      </div>
      <ul className="rail-list">
        {RAILWAY_NETWORKS.map((network) => {
          const countryExpanded = railCountryId === network.id
          const regionListId = `rail-network-${network.id}`

          return (
            <li key={network.id} className="rail-list__item">
              <button
                type="button"
                className="rail-toggle"
                aria-expanded={network.enabled ? countryExpanded : undefined}
                aria-controls={network.enabled ? regionListId : undefined}
                disabled={!network.enabled}
                onClick={() => {
                  if (!network.enabled) return
                  setRailCountryId(countryExpanded ? null : network.id)
                  setRailRegionId(null)
                }}
              >
                <span>
                  {network.name}
                  {!network.enabled && '（即將推出）'}
                </span>
                {network.enabled && (
                  <span className="rail-toggle__mark" aria-hidden="true">
                    {countryExpanded ? '−' : '+'}
                  </span>
                )}
              </button>

              {network.enabled && countryExpanded && (
                <ul id={regionListId} className="rail-regions">
                  {network.regions.map((region) => {
                    const regionExpanded = railRegionId === region.id
                    const operatorListId = `rail-region-${region.id}`

                    return (
                      <li key={region.id}>
                        <button
                          type="button"
                          className="rail-toggle rail-toggle--region"
                          aria-expanded={regionExpanded}
                          aria-controls={operatorListId}
                          onClick={() =>
                            setRailRegionId(regionExpanded ? null : region.id)
                          }
                        >
                          <span>{region.name}</span>
                          <span className="rail-toggle__mark" aria-hidden="true">
                            {regionExpanded ? '−' : '+'}
                          </span>
                        </button>

                        {regionExpanded && (
                          <ul id={operatorListId} className="rail-operators">
                            {region.operators.map((operator) => (
                              <li key={operator.id}>
                                <button
                                  type="button"
                                  className="rail-operator"
                                  onClick={() =>
                                    showToast(`「${operator.name}」路線圖內容準備中`)
                                  }
                                >
                                  {operator.name}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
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
    </>
  )
}
