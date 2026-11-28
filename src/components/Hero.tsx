import { useEffect, useRef } from 'react'
import { BRAND } from '../data/options'
import { scrollToId } from '../lib/planner'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import './Hero.css'

export function Hero() {
  const heroRef = useRef<HTMLElement | null>(null)
  const reducedMotion = usePrefersReducedMotion()

  /* 輕微視差：只更新 CSS 變數（transform / opacity），以 rAF 節流。 */
  useEffect(() => {
    const hero = heroRef.current
    if (!hero) return

    if (reducedMotion) {
      hero.style.removeProperty('--hero-shift')
      hero.style.removeProperty('--hero-fade')
      hero.style.removeProperty('--hero-orb-shift')
      return
    }

    let frame = 0

    const update = () => {
      frame = 0
      const scrollTop = Math.min(window.scrollY, window.innerHeight)
      const fade = Math.max(0.32, 1 - scrollTop / (window.innerHeight * 0.85))
      hero.style.setProperty('--hero-shift', `${(scrollTop * 0.14).toFixed(1)}px`)
      hero.style.setProperty('--hero-fade', fade.toFixed(3))
      hero.style.setProperty('--hero-orb-shift', `${(-scrollTop * 0.16).toFixed(1)}px`)
    }

    const scheduleUpdate = () => {
      if (frame) return
      frame = window.requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', scheduleUpdate, { passive: true })

    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', scheduleUpdate)
    }
  }, [reducedMotion])

  return (
    <section id="top" ref={heroRef} className="hero" aria-labelledby="hero-title">
      <div className="hero__backdrop" aria-hidden="true">
        <span className="hero__orb hero__orb--one" />
        <span className="hero__orb hero__orb--two" />
        <span className="hero__grid" />
      </div>

      <div className="hero__inner container">
        <p className="hero__eyebrow">香港首發 · HONG KONG</p>

        <h1 className="hero__brand" id="hero-title">
          <span className="hero__brand-name">{BRAND.name}</span>
          <span className="hero__brand-en">{BRAND.english}</span>
        </h1>

        <p className="hero__tagline">{BRAND.tagline}</p>

        <div className="hero__actions">
          <button
            type="button"
            className="button button--primary"
            onClick={() => scrollToId('planner', reducedMotion)}
          >
            開始規劃
            <span aria-hidden="true">→</span>
          </button>
        </div>

        <ul className="hero__chips" aria-label="網站特點">
          <li>香港首發</li>
          <li>靜態推薦</li>
          <li>零 Token</li>
        </ul>
      </div>

      <p className="hero__scroll-cue" aria-hidden="true">
        <span className="hero__scroll-line" />
        向下滑動
      </p>
    </section>
  )
}
