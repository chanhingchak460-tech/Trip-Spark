import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { TravelTip } from '../data/tips'
import './AdviceModal.css'

interface AdviceModalProps {
  tip: TravelTip | null
  onClose: () => void
}

export function AdviceModal({ tip, onClose }: AdviceModalProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!tip) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [tip, onClose])

  if (!tip) return null

  return createPortal(
    <div
      className="advice-modal"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="advice-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="advice-modal-title"
      >
        <header className="advice-modal__head">
          <div>
            <p className="advice-modal__kicker">旅遊建議 · 實用指南</p>
            <h2 className="advice-modal__title" id="advice-modal-title">
              {tip.label}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="advice-modal__close"
            onClick={onClose}
            aria-label="關閉旅遊建議"
          >
            ✕
          </button>
        </header>
        <ul className="advice-modal__list">
          {tip.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <p className="advice-modal__foot">一般性原則，出發前請以官方最新公布為準。</p>
      </div>
    </div>,
    document.body,
  )
}
