import { useRef } from 'react'

/*
 * A horizontal swipe on a phone (F21, Eric 2026-11-26: "the animations and carousels swipeable on a
 * phone"): left for the next item, right for the previous. Touch only, so a mouse still clicks; a
 * mostly vertical move is the page scrolling and is left alone (the element keeps touch-action: pan-y).
 */
export function useSwipe(onNext, onPrev, min = 40) {
  const start = useRef(null)
  return {
    onTouchStart: (e) => {
      const t = e.touches[0]
      start.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
    },
    onTouchEnd: (e) => {
      const s = start.current
      start.current = null
      if (!s) return
      const t = e.changedTouches[0]
      const dx = t.clientX - s.x
      const dy = t.clientY - s.y
      if (Math.abs(dx) < min || Math.abs(dx) < 1.5 * Math.abs(dy)) return
      if (dx < 0) onNext()
      else onPrev()
    },
  }
}
