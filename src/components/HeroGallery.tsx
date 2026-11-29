import { useEffect, useRef, useState } from 'react'
import { HERO_GALLERY_SLIDES } from '../data/heroGallery'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import './HeroGallery.css'

const DESKTOP_QUERY = '(min-width: 1100px)'
const ROTATION_MS = 4200
const FADE_MS = 1300
const SLIDES = HERO_GALLERY_SLIDES

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="7" y="5" width="3.5" height="14" rx="1" fill="currentColor" />
      <rect x="13.5" y="5" width="3.5" height="14" rx="1" fill="currentColor" />
    </svg>
  )
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 5.6c0-1 1.1-1.6 1.9-1L19 11c.8.5.8 1.6 0 2.1L9.9 19.4c-.8.6-1.9 0-1.9-1V5.6Z" fill="currentColor" />
    </svg>
  )
}

export function HeroGallery() {
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const reducedMotion = usePrefersReducedMotion()
  const [index, setIndex] = useState(0)
  const [outgoingIndex, setOutgoingIndex] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [documentHidden, setDocumentHidden] = useState(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
  )
  const indexRef = useRef(0)

  useEffect(() => {
    indexRef.current = index
  }, [index])

  /* 分頁切到背景時暫停，回到前景後（若非手動暫停）繼續。 */
  useEffect(() => {
    const handleVisibilityChange = () => {
      setDocumentHidden(document.visibilityState === 'hidden')
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  useEffect(() => {
    if (!isDesktop || reducedMotion || paused || documentHidden) return

    const timer = window.setInterval(() => {
      const nextIndex = (indexRef.current + 1) % SLIDES.length
      setOutgoingIndex(indexRef.current)
      indexRef.current = nextIndex
      setIndex(nextIndex)
    }, ROTATION_MS)

    return () => window.clearInterval(timer)
  }, [isDesktop, reducedMotion, paused, documentHidden])

  /* 讓上一幅在 crossfade 完成後卸載。 */
  useEffect(() => {
    if (outgoingIndex === null) return
    const timer = window.setTimeout(() => setOutgoingIndex(null), FADE_MS)
    return () => window.clearTimeout(timer)
  }, [outgoingIndex])

  useEffect(() => {
    if (reducedMotion || !isDesktop) setOutgoingIndex(null)
  }, [reducedMotion, isDesktop])

  /* 預載下一幅，避免切換時空白。 */
  useEffect(() => {
    if (!isDesktop) return
    const nextSlide = SLIDES[(index + 1) % SLIDES.length]
    const preload = new Image()
    preload.src = nextSlide.src
  }, [index, isDesktop])

  if (!isDesktop) return null

  const activeSlide = SLIDES[index]
  const outgoingSlide = outgoingIndex === null ? null : SLIDES[outgoingIndex]
  const toggleLabel = paused ? '播放圖片輪播' : '暫停圖片輪播'

  return (
    <div
      className="hero-gallery"
      role="group"
      aria-label="香港、台灣、日本、韓國旅遊圖片輪播"
    >
      <div className="hero-gallery__visual">
        {outgoingSlide && (
          <img
            key={`outgoing-${outgoingIndex}`}
            className="hero-gallery__image hero-gallery__image--outgoing"
            src={outgoingSlide.src}
            alt=""
            aria-hidden="true"
            decoding="async"
            onError={(event) => {
              event.currentTarget.classList.add('hero-gallery__image--failed')
            }}
          />
        )}
        <img
          key={`active-${index}`}
          className="hero-gallery__image hero-gallery__image--active"
          src={activeSlide.src}
          alt={activeSlide.alt}
          decoding="async"
          loading="lazy"
          onError={(event) => {
            event.currentTarget.classList.add('hero-gallery__image--failed')
          }}
        />
      </div>

      <div className="hero-gallery__ui">
        <p className="hero-gallery__caption" aria-hidden="true">
          <span className="hero-gallery__destination">{activeSlide.destinationName}</span>
          <span className="hero-gallery__english">{activeSlide.destinationEnglishName}</span>
          <span className="hero-gallery__category">{activeSlide.category}</span>
        </p>

        {!reducedMotion && (
          <button
            type="button"
            className="hero-gallery__toggle"
            aria-label={toggleLabel}
            title={toggleLabel}
            onClick={() => setPaused((current) => !current)}
          >
            {paused ? <PlayIcon /> : <PauseIcon />}
          </button>
        )}
      </div>
    </div>
  )
}
