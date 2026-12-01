import { useRef } from 'react'

/*
 * A horizontal swipe on a phone (F21, Eric 2026-11-26: "the animations and carousels swipeable on a
 * phone"): left for the next item, right for the previous. Touch only, so a mouse still clicks; a
 * mostly vertical move is the page scrolling and is left alone (the element keeps touch-action: pan-y).
 *
 * The end is heard on the element the finger landed on, not on the carousel. A touch belongs to that
 * element to the end: when a redraw takes it off the page mid-swipe (touching the carousel pauses it,
 * which redrew its drawing; the tour redraws at each beat), its touchend no longer climbs to the
 * carousel and the swipe was lost (Eric, on his phone, 2026-11-30).
 */
export function useSwipe(onNext, onPrev, min = 40) {
  const drop = useRef(null)
  const onTouchStart = (e) => {
    drop.current?.()
    if (e.touches.length !== 1) return     // a second finger is a pinch
    const el = e.target
    const { clientX: x, clientY: y } = e.touches[0]
    const stop = () => {
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', stop)
      drop.current = null
    }
    const end = (ev) => {
      stop()
      const t = ev.changedTouches[0]
      const dx = t.clientX - x
      const dy = t.clientY - y
      // More across than down is enough: a thumb swipes at a slant, and the browser has already
      // cancelled the touch if it took the move for a scroll.
      if (Math.abs(dx) < min || Math.abs(dx) <= Math.abs(dy)) return
      if (dx < 0) onNext()
      else onPrev()
    }
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', stop)
    drop.current = stop
  }
  return { onTouchStart }
}
