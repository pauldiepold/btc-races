import type { ComponentPublicInstance, ShallowRef } from 'vue'
import { isNavigationFailure, NavigationFailureType } from 'vue-router'
import { emptyEventFilter, eventFilterQuery, parseEventFilter, type EventFilter } from '~~/shared/utils/event-filter'

/** So lange nach dem letzten Buchstaben kommt der Suchbegriff in die Adresse. */
const SEARCH_DELAY = 300

/**
 * Filter der Eventliste dieser Seite. `filter` gilt sofort, die Adresse zieht nach und
 * ersetzt dabei den Verlaufseintrag. Ändert sich die Adresse von außen (Tab „Events“,
 * Zurück), folgt der Filter ihr.
 *
 * Die Adresse wartet beim Tippen einer Suche und solange das Filter-Sheet offen ist
 * (`sheetOpen`): Das Sheet hat einen eigenen Verlaufseintrag, der beim Schließen samt
 * seiner Adresse verschwindet. Verlässt man die Seite vorher, wird die Adresse nachgeholt.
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
  const searchOpened = ref(false)

  /** Der Filter ist der Adresse voraus. */
  let unwritten = false
  /** Adresse, die gerade geschrieben wird: Sie kommt nicht von außen. */
  let writing: string | null = null
  /** Eine Navigation von außen läuft. Jetzt zu schreiben bräche sie ab. */
  let navigating = false
  let searchTimer: ReturnType<typeof setTimeout> | undefined

  const address = () => router.resolve({ path, query: eventFilterQuery(filter.value, options()) }).fullPath

  async function writeAddress() {
    clearTimeout(searchTimer)
    // Schließt das Sheet, weil man die Seite verlässt, gehört die Adresse schon einer anderen.
    if (sheetOpen.value || navigating || !unwritten || router.currentRoute.value.path !== path) return
    const written = filter.value
    const fullPath = address()
    writing = fullPath
    try {
      await router.replace(fullPath)
    }
    finally {
      if (writing === fullPath) writing = null
    }
    // Ein Tipp auf ein Event kann das Schreiben abbrechen, ein Buchstabe es überholen.
    if (filter.value === written && router.currentRoute.value.fullPath === fullPath) unwritten = false
  }

  // Läuft das Zurück des Sheets noch, hält `sheet-history` den Router so lange auf.
  watch(sheetOpen, writeAddress)

  async function change(next: EventFilter) {
    const typing = !!next.search && next.search !== filter.value.search
    // Der Browser hält sonst eine sichtbare Zeile an ihrem Platz und verschiebt damit den Listenanfang.
    const { style } = document.documentElement
    style.overflowAnchor = 'none'
    filter.value = next
    unwritten = true
    clearTimeout(searchTimer)
    if (typing) searchTimer = setTimeout(writeAddress, SEARCH_DELAY)
    else writeAddress()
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

  /**
   * Suche für `AppTopBar`: `null` heißt Feld zu. Mit Suchbegriff ist es immer offen, auch bei
   * der Ankunft über die Adresse; leer bleibt es offen, bis man es schließt.
   */
  const search = computed({
    get: () => searchOpened.value || filter.value.search ? filter.value.search : null,
    set: (value) => {
      searchOpened.value = value !== null
      if ((value ?? '') !== filter.value.search) change({ ...filter.value, search: value ?? '' })
    },
  })

  /** Setzt Filter und Suche zurück und schließt das Suchfeld. */
  function reset() {
    searchOpened.value = false
    change(emptyEventFilter)
  }

  /**
   * Holt die Adresse nach, bevor eine andere Seite kommt: direkt im Verlauf, denn
   * `router.replace` bräche den Seitenwechsel ab.
   */
  function catchUpAddress(to: { path: string }) {
    if (!unwritten || to.path === path) return
    const { history } = router.options
    // Bei Zurück und Vorwärts steht der Browser schon auf dem Eintrag der anderen Seite.
    if (router.resolve(history.location).path === path) history.replace(address())
  }

  const stopListening: (() => void)[] = []
  // Erst nach dem Einhängen: So läuft das Nachholen nach `sheet-history`, das vorher den Eintrag
  // eines offenen Sheets abräumt.
  onMounted(() => stopListening.push(
    router.beforeEach((to) => {
      navigating = to.fullPath !== writing
    }),
    router.beforeResolve(catchUpAddress),
    router.onError((_error, to) => {
      if (to.fullPath === writing) return
      navigating = false
      writeAddress()
    }),
    router.afterEach(async (to, from, failure) => {
      // Abgebrochen heißt: Eine neuere Navigation läuft schon und meldet sich selbst.
      if (to.fullPath === writing || isNavigationFailure(failure, NavigationFailureType.cancelled)) return
      navigating = false
      // „Dupliziert“ heißt: Tipp auf den Tab „Events“, obwohl man schon dort ist.
      if (failure && !isNavigationFailure(failure, NavigationFailureType.duplicated)) {
        writeAddress()
        return
      }
      if (to.path !== path) return
      clearTimeout(searchTimer)
      filter.value = parseEventFilter(to.query, options())
      searchOpened.value = false
      unwritten = false
      // Beim Wechsel von einer anderen Seite setzt der Router die Scroll-Position.
      if (from.path !== path) return
      await nextTick()
      window.scrollTo(0, 0)
    }),
  ))
  onBeforeUnmount(() => {
    clearTimeout(searchTimer)
    stopListening.forEach(stop => stop())
  })

  return { filter: readonly(filter), change, reset, search, sheetOpen }
}
