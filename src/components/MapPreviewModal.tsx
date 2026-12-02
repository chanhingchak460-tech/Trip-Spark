import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { MapType } from '../lib/catalog'
import './MapPreviewModal.css'

export interface MapPreviewData {
  id: string
  name: string
  type: MapType
  displayUrl: string
  openUrl?: string
  sourceName: string
  sourceUrl?: string
  note?: string
}

interface MapPreviewModalProps {
  data: MapPreviewData | null
  onClose: () => void
}

const MIN_SCALE = 1
const MAX_SCALE = 6
const clampScale = (value: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, value))

export function MapPreviewModal({ data, onClose }: MapPreviewModalProps) {
  const [fullscreen, setFullscreen] = useState(false)
  const [imageError, setImageError] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [scale, setScale] = useState(1)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map())
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null)
  const pinch = useRef<{ distance: number; scale: number } | null>(null)

  useEffect(() => {
    setFullscreen(false)
    setImageError(false)
    setScale(1)
  }, [data?.id])

  useEffect(() => {
    const query = window.matchMedia('(max-width: 760px)')
    const update = () => setIsMobile(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  /* 鎖定背景滾動 */
  useEffect(() => {
    if (!data) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = previous
    }
  }, [data])

  /* ESC：先關全螢幕，再關彈窗 */
  useEffect(() => {
    if (!data) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      if (fullscreen) setFullscreen(false)
      else onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [data, fullscreen, onClose])

  /* 全螢幕滾輪縮放（非 passive，才可 preventDefault） */
  useEffect(() => {
    if (!fullscreen) return
    const element = canvasRef.current
    if (!element) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      setScale((previous) =>
        clampScale(previous + (event.deltaY < 0 ? 0.25 : -0.25)),
      )
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [fullscreen])

  if (!data) return null

  const label = data.type === 'pdf' ? 'PDF' : data.type === 'image' ? '圖片' : '互動'

  const openFallback = data.openUrl ? (
    <a
      className="map-modal__open"
      href={data.openUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      在新分頁開啟原始檔案 ↗
    </a>
  ) : null

  const renderBody = () => {
    if (data.type === 'image' && !imageError) {
      return (
        <div className="map-modal__image-wrap">
          <img
            className="map-modal__image"
            src={data.displayUrl}
            alt={data.name}
            onError={() => setImageError(true)}
          />
        </div>
      )
    }

    if (data.type === 'image' && imageError) {
      return (
        <div className="map-modal__fallback">
          <p>圖片未能載入，可能是來源網站限制直接顯示。</p>
          {openFallback}
        </div>
      )
    }

    if (data.type === 'pdf') {
      if (isMobile) {
        return (
          <div className="map-modal__fallback">
            <p>您的瀏覽器不支援內嵌 PDF，請點擊下方按鈕查看。</p>
            {openFallback}
          </div>
        )
      }
      return (
        <div className="map-modal__pdf">
          <iframe
            className="map-modal__frame"
            src={data.displayUrl}
            title={`${data.name} PDF`}
          />
          <p className="map-modal__hint">
            如 PDF 未能顯示，可使用下方「在新分頁開啟原始檔案」。
          </p>
        </div>
      )
    }

    return (
      <div className="map-modal__fallback">
        <p>此路線圖為官方互動網頁，無法穩定內嵌於本站。</p>
        {openFallback}
      </div>
    )
  }

  const onCanvasPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const element = canvasRef.current
    if (!element) return
    element.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), scale }
      drag.current = null
    } else if (pointers.current.size === 1 && scale > 1) {
      drag.current = {
        x: event.clientX,
        y: event.clientY,
        left: element.scrollLeft,
        top: element.scrollTop,
      }
    }
  }

  const onCanvasPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })

    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      setScale(clampScale((pinch.current.scale * distance) / pinch.current.distance))
      return
    }

    const element = canvasRef.current
    if (element && drag.current) {
      element.scrollLeft = drag.current.left - (event.clientX - drag.current.x)
      element.scrollTop = drag.current.top - (event.clientY - drag.current.y)
    }
  }

  const onCanvasPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    if (pointers.current.size === 0) drag.current = null
  }

  return createPortal(
    <div
      className="map-modal"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="map-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="map-modal-title"
      >
        <header className="map-modal__head">
          <div>
            <p className="map-modal__kicker">路線圖預覽 · {label}</p>
            <h2 className="map-modal__title" id="map-modal-title">
              {data.name}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="map-modal__close"
            onClick={onClose}
            aria-label="關閉預覽"
          >
            ✕
          </button>
        </header>

        {renderBody()}

        <footer className="map-modal__foot">
          <p className="map-modal__source">
            來源：
            {data.sourceUrl ? (
              <a href={data.sourceUrl} target="_blank" rel="noopener noreferrer">
                {data.sourceName}
              </a>
            ) : (
              data.sourceName
            )}
          </p>
          {data.note && <p className="map-modal__note">{data.note}</p>}
          {openFallback}
        </footer>

        {data.type === 'image' && !imageError && (
          <button
            type="button"
            className="map-modal__zoom"
            onClick={() => setFullscreen(true)}
            aria-label="放大檢視"
          >
            🔍
          </button>
        )}
      </div>

      {fullscreen && (
        <div
          className="map-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${data.name} 全螢幕`}
          onClick={(event) => {
            if (event.target === event.currentTarget) setFullscreen(false)
          }}
        >
          <div className="map-lightbox__bar">
            <span className="map-lightbox__name">{data.name}</span>
            <button
              type="button"
              className="map-lightbox__close"
              onClick={() => setFullscreen(false)}
              aria-label="關閉全螢幕"
            >
              ✕
            </button>
          </div>
          <div
            className="map-lightbox__canvas"
            ref={canvasRef}
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove}
            onPointerUp={onCanvasPointerUp}
            onPointerCancel={onCanvasPointerUp}
          >
            <img
              className="map-lightbox__image"
              src={data.displayUrl}
              alt={data.name}
              draggable={false}
              style={{ width: `${scale * 100}%`, maxWidth: 'none' }}
            />
          </div>
          <div className="map-lightbox__controls">
            <button
              type="button"
              onClick={() => setScale((value) => clampScale(value - 0.5))}
              aria-label="縮小"
            >
              −
            </button>
            <span className="map-lightbox__scale">{Math.round(scale * 100)}%</span>
            <button
              type="button"
              onClick={() => setScale((value) => clampScale(value + 0.5))}
              aria-label="放大"
            >
              ＋
            </button>
            <button type="button" onClick={() => setScale(1)}>
              重設
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}
