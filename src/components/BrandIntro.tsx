import { BRAND } from '../data/options'
import { useReveal } from '../hooks/useReveal'
import './BrandIntro.css'

export function BrandIntro() {
  const revealRef = useReveal<HTMLElement>()

  return (
    <section
      ref={revealRef}
      className="brand-intro section"
      aria-labelledby="brand-intro-title"
    >
      <div className="container brand-intro__grid">
        <div className="brand-intro__heading">
          <p className="section-eyebrow" data-reveal>
            關於旅朋友
          </p>
          <h2 id="brand-intro-title" className="section-title" data-reveal>
            先玩熟香港，
            <br />
            再慢慢走向世界
          </h2>
        </div>

        <div className="brand-intro__body">
          <p className="brand-intro__text" data-reveal>
            {BRAND.description}
          </p>
          <ul className="brand-intro__badges" data-reveal>
            <li>香港首發</li>
            <li>靜態資料</li>
            <li>免註冊即用</li>
            <li>零 Token</li>
          </ul>
        </div>
      </div>
    </section>
  )
}
