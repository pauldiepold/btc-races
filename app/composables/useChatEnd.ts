/** So viel darf bis zum Ende fehlen, etwa durch gerundete Scroll-Stände. */
const TOLERANCE = 8
/** Länger dauert kein sanftes Scrollen. Safari kennt `scrollend` erst seit Kurzem. */
const MAX_SCROLL_MS = 1500

/**
 * Ende eines Chats, bei dem die Seite scrollt: Ist es zu sehen, und wie kommt man hin?
 * `root` schließt mit der fest unten klebenden Eingabe ab.
 */
export function useChatEnd(root: Readonly<Ref<HTMLElement | null>>) {
  /** Folgt Scrollen und Inhalt. Bis zur ersten Messung `true`. */
  const atEnd = ref(true)

  /** Misst sofort, etwa direkt nach einer Änderung am Inhalt. */
  function measure(): boolean {
    if (root.value) atEnd.value = root.value.getBoundingClientRect().bottom <= window.innerHeight + TOLERANCE
    return atEnd.value
  }

  /**
   * Fertig, sobald das Ende erreicht oder das Scrollen abgebrochen ist. `smooth` springt
   * bei reduzierter Bewegung.
   */
  async function scrollToEnd(behavior: 'instant' | 'smooth' = 'instant') {
    const smooth = behavior === 'smooth' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // Nicht ans Seitenende: Am Desktop folgt darunter noch der Footer.
    root.value?.scrollIntoView({ block: 'end', behavior: smooth ? 'smooth' : 'instant' })
    if (smooth && !measure()) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(done, MAX_SCROLL_MS)
        function done() {
          clearTimeout(timer)
          document.removeEventListener('scrollend', done)
          resolve()
        }
        document.addEventListener('scrollend', done)
      })
    }
    measure()
  }

  let observer: ResizeObserver | null = null
  onMounted(() => {
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    // Neue, geänderte und gelöschte Kommentare. `border-box`: Der Platz für die Tastatur ist Innenabstand.
    observer = new ResizeObserver(measure)
    if (root.value) observer.observe(root.value, { box: 'border-box' })
  })
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', measure)
    window.removeEventListener('resize', measure)
    observer?.disconnect()
  })

  return { atEnd, measure, scrollToEnd }
}
