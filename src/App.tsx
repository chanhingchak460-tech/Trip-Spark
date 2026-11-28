import { useState } from 'react'
import { Hero } from './components/Hero'
import { BrandIntro } from './components/BrandIntro'
import { SiteHeader } from './components/SiteHeader'
import { ScrollProgress } from './components/ScrollProgress'
import { PlannerForm } from './components/PlannerForm'
import { ResultsSection } from './components/ResultsSection'
import type { PlannerRequest } from './lib/planner'

export default function App() {
  const [request, setRequest] = useState<PlannerRequest | null>(null)

  return (
    <>
      <a className="skip-link" href="#main">
        跳到主要內容
      </a>

      <ScrollProgress />
      <SiteHeader />

      <main id="main">
        <Hero />
        <BrandIntro />
        <PlannerForm onPlanSubmit={setRequest} />
        <ResultsSection request={request} />
      </main>

      <footer className="site-footer">
        <div className="container site-footer__inner">
          <p>
            <span className="site-footer__brand">旅朋友 TRIP SPARK</span>
            <span aria-hidden="true"> · </span>
            香港首發
          </p>
          <p>靜態示例資料 · 不呼叫外部 API · 零 Token</p>
        </div>
      </footer>
    </>
  )
}
