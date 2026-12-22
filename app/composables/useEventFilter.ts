import type { ComponentPublicInstance, ShallowRef } from 'vue'
import { isNavigationFailure, NavigationFailureType } from 'vue-router'
import { eventFilterQuery, parseEventFilter, type EventFilter } from '~~/shared/utils/event-filter'

/**
 * Filter der Eventliste dieser Seite. `filter` gilt sofort, die Adresse zieht nach und
 * ersetzt dabei den Verlaufseintrag. Ändert sich die Adresse von außen (Tab „Events“,
 * Zurück), folgt der Filter ihr.
 *
 * Solange das Filter-Sheet offen ist (`sheetOpen`), wartet die Adresse: Das Sheet hat einen
 * eigenen Verlaufseintrag, der beim Schließen samt seiner Adresse verschwindet.
 *
 * Jede Änderung beginnt die Liste oben, der Rand über ihr ist ihr `scroll-margin-top`.
 */
export function useEventFilter(list: Readonly<ShallowRef<ComponentPublicInstance | null>>) {
  const { path, query } = useRoute()
  const router = useRouter()
  const { loggedIn } = useUserSession()
  const options = () => ({ guest: !loggedIn.value })

  const filter = shallowRef(parseEventFilter(query, options()))

  const sheetOpen = ref(false)

  /** Der Filter ist der Adresse voraus. */
  let unwritten = false
  /** Adresse, die gerade geschrieben wird: Sie kommt nicht von außen. */
  let writing: string | null = null

  async function writeAddress() {
    // Schließt das Sheet, weil man die Seite verlässt, gehört die Adresse schon einer anderen.
    if (sheetOpen.value || !unwritten || router.currentRoute.value.path !== path) return
    unwritten = false
    const { fullPath } = router.resolve({ path, query: eventFilterQuery(filter.value, options()) })
    writing = fullPath
    await router.replace(fullPath)
    if (writing === fullPath) writing = null
  }

  // Läuft das Zurück des Sheets noch, hält `sheet-history` den Router so lange auf.
  watch(sheetOpen, writeAddress)

  async function change(next: EventFilter) {
    // Der Browser hält sonst eine sichtbare Zeile an ihrem Platz und verschiebt damit den Listenanfang.
    const { style } = document.documentElement
    style.overflowAnchor = 'none'
    filter.value = next
    unwritten = true
    writeAddress()
    await nextTick()
    scrollToStart()
    requestAnimationFrame(() => requestAnimationFrame(() => {
      style.overflowAnchor = ''
    }))
  }

  /** Nur nach oben: Am Desktop bleibt die klebende Filterzeile so unter dem Mauszeiger stehen. */
  function scrollToStart() {
    const el = list.value?.$el as HTMLElement | undefined
    if (el && el.getBoundingClientRect().top < Number.parseFloat(getComputedStyle(el).scrollMarginTop)) el.scrollIntoView()
  }

  let stopListening: (() => void) | undefined
  onMounted(() => {
    stopListening = router.afterEach(async (to, from, failure) => {
      if (to.path !== path || to.fullPath === writing) return
      // „Dupliziert“ heißt: Tipp auf den Tab „Events“, obwohl man schon dort ist.
      if (failure && !isNavigationFailure(failure, NavigationFailureType.duplicated)) return
      filter.value = parseEventFilter(to.query, options())
      unwritten = false
      // Beim Wechsel von einer anderen Seite setzt der Router die Scroll-Position.
      if (from.path !== path) return
      await nextTick()
      window.scrollTo(0, 0)
    })
  })
  onBeforeUnmount(() => stopListening?.())

  return { filter: readonly(filter), change, sheetOpen }
}
