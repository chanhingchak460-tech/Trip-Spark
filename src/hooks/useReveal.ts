import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

/**
 * 觀察容器內所有 `[data-reveal]` 子元素，進入視窗時加上 `.is-visible`。
 * - 以 CSS transform / opacity 呈現，避免 layout thrash。
 * - 減少動效或瀏覽器不支援 IO 時，直接顯示所有內容。
 * - 傳入 deps 可在動態內容（例如推薦結果）重新掛載後重新觀察。
 */
export function useReveal<T extends HTMLElement>(deps: readonly unknown[] = []) {
  const rootRef = useRef<T | null>(null)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const items = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'))
    if (root.hasAttribute('data-reveal')) items.unshift(root)

    if (reducedMotion || !('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-visible'))
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    )

    items.forEach((item) => observer.observe(item))
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, ...deps])

  return rootRef
}
