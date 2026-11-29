import { useEffect, useState } from 'react'
import { Hero } from './components/Hero'
import { BrandIntro } from './components/BrandIntro'
import { SiteHeader } from './components/SiteHeader'
import { ScrollProgress } from './components/ScrollProgress'
import { PlannerForm } from './components/PlannerForm'
import { ResultsSection } from './components/ResultsSection'
import { RailOperatorPage } from './components/RailOperatorPage'
import { HK_RAIL_OPERATORS } from './data/hk'
import type { PlannerRequest } from './lib/planner'

/** 以 hash 路由支援 `#/rail/<operator_id>`，兼容 GitHub Pages 靜態託管。 */
function parseRailRoute(): string | null {
  const match = /^#\/rail\/([A-Za-z0-9_]+)$/.exec(window.location.hash)
  return match ? match[1] : null
}

export default function App() {
  const [request, setRequest] = useState<PlannerRequest | null>(null)
  const [railOperatorId, setRailOperatorId] = useState<string | null>(() =>
    parseRailRoute(),
  )

  useEffect(() => {
    const onHashChange = () => setRailOperatorId(parseRailRoute())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const isRailPage = railOperatorId !== null
  const railOperator = isRailPage
    ? HK_RAIL_OPERATORS.find(
        (operator) => operator.operator_id === railOperatorId,
      )
    : undefined

  return (
    <>
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        跳到主要內容
      </a>

      <ScrollProgress />
      <SiteHeader />

      <main id="main" tabIndex={-1}>
        {isRailPage ? (
          <RailOperatorPage operator={railOperator} />
        ) : (
          <>
            <Hero />
            <BrandIntro />
            <PlannerForm onPlanSubmit={setRequest} />
            <ResultsSection request={request} />
          </>
        )}
      </main>

      <footer className="site-footer">
        <div className="container site-footer__inner">
          <p>
            <span className="site-footer__brand">旅朋友 TRIP SPARK</span>
            <span aria-hidden="true"> · </span>
            香港首發
          </p>
          <p>靜態旅遊資料 · 不呼叫外部 API · 零 Token</p>
        </div>
      </footer>
    </>
  )
}
