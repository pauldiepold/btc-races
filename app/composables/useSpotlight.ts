import { spotlightBox } from '~~/shared/utils/spotlight'

/** Im Verlauf einer Folge liegen nur 3 px zwischen zwei Blasen. */
const PADDING = { x: 6, y: 3 }
const SCROLL_MS = 250

/** Leisten, die über dem Chat kleben. Ohne `data-sticky-bar` scheint der helle Ausschnitt durch sie hindurch. */
const stickyBars = (edge: 'top' | 'bottom') => [...document.querySelectorAll<HTMLElement>(`[data-sticky-bar="${edge}"]`)]

/** Unterkante der oben klebenden Leisten, auch wenn eine davon gerade noch nicht klebt. */
export function stickyTop() {
  return Math.max(0, ...stickyBars('top').map(bar => (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight))
}

/**
 * Klassen für das Overlay des Sheets: Es ist selbst durchsichtig, dunkel ist der Schatten um den
 * Ausschnitt. So blendet er mit dem Overlay ein und aus, und ein Tipp darauf trifft weiter das Overlay.
 */
export const SPOTLIGHT_OVERLAY = 'spotlight overflow-hidden bg-transparent after:absolute after:top-(--spotlight-top) after:left-(--spotlight-left) after:h-(--spotlight-height) after:w-(--spotlight-width) after:rounded-md after:shadow-[0_0_0_200vmax_rgb(0_0_0/0.62)]'

/**
 * Lässt eine Zeile des Chats hell, während ein Sheet mit `SPOTLIGHT_OVERLAY` den Rest abdunkelt.
 * Der Ausschnitt folgt der Zeile in jedem Frame, bis das Overlay ausgeblendet ist.
 *
 * `scrollBy` scrollt selbst statt mit `behavior: 'smooth'`: Der Browser scrollte sonst neben dem
 * Hauptthread her, und der Ausschnitt liefe der Zeile hinterher.
 */
export function useSpotlight(isOpen: () => boolean) {
  let frame = 0
  let row: HTMLElement | null = null
  let applied = ''
  let scroll: { from: number, delta: number, start: number } | null = null

  function parts() {
    if (!row?.isConnected) return []
    // Die Spalte neben dem Profilbild ist so breit wie der Chat, ihr Inhalt nicht.
    // Ohne Profilbild steht links nur ein leerer Platzhalter.
    return [...row.querySelectorAll(':scope > :not([aria-hidden])')]
      .flatMap(child => child instanceof HTMLDivElement ? [...child.children] : [child])
      .map(el => el.getBoundingClientRect())
  }

  function place(overlay: HTMLElement) {
    const origin = overlay.getBoundingClientRect()
    const box = spotlightBox(parts(), {
      top: Math.max(origin.top, ...stickyBars('top').map(bar => bar.getBoundingClientRect().bottom)),
      bottom: Math.min(origin.bottom, ...stickyBars('bottom').map(bar => bar.getBoundingClientRect().top)),
    }, PADDING) ?? { top: origin.top, left: origin.left, width: 0, height: 0 }
    const values = {
      top: box.top - origin.top,
      left: box.left - origin.left,
      width: box.width,
      height: box.height,
    }
    const key = JSON.stringify(values)
    if (key === applied) return
    applied = key
    for (const [name, value] of Object.entries(values)) overlay.style.setProperty(`--spotlight-${name}`, `${value}px`)
  }

  function stop() {
    cancelAnimationFrame(frame)
    frame = 0
    row = null
    scroll = null
  }

  function tick(now: number) {
    if (scroll) {
      const progress = Math.min(1, Math.max(0, now - scroll.start) / SCROLL_MS)
      window.scrollTo({ top: scroll.from + scroll.delta * (1 - (1 - progress) ** 3), behavior: 'instant' })
      if (progress === 1) scroll = null
    }
    const overlay = document.querySelector<HTMLElement>('.spotlight')
    if (overlay) place(overlay)
    // Das Overlay bleibt noch, während es ausblendet.
    else if (!isOpen()) return stop()
    frame = requestAnimationFrame(tick)
  }

  function start(target: HTMLElement | null) {
    stop()
    row = target
    applied = ''
    frame = requestAnimationFrame(tick)
  }

  function scrollBy(delta: number) {
    if (prefersReducedMotion()) window.scrollBy({ top: delta, behavior: 'instant' })
    else scroll = { from: window.scrollY, delta, start: performance.now() }
  }

  onBeforeUnmount(stop)

  return { start, scrollBy }
}
