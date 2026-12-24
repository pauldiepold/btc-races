import type { ShallowRef } from 'vue'
import { isNavigationFailure, NavigationFailureType, type LocationQuery, type RouteLocationNormalized } from 'vue-router'
import {
  initialFilterAddress,
  nextFilterAddress,
  type FilterAddressEffect,
  type FilterAddressEvent,
  type FilterAddressState,
  type FilterNavigationOutcome,
} from '~~/shared/utils/filter-address'

/** So lange nach dem letzten Buchstaben kommt der Suchbegriff in die Adresse. */
const SEARCH_DELAY = 300

interface ListFilterOptions<F> {
  /** Ohne Filter und Suche. */
  empty: F
  /** Filter aus der Adresse. Unbekanntes und Widersprüchliches entfällt still. */
  parse: (query: LocationQuery) => F
  /** Gegenstück zu `parse`, nur mit dem, was gesetzt ist. */
  toQuery: (filter: F) => Record<string, string>
}

/** Suchbegriff eines Filters. Listen ohne Suche haben das Feld nicht. */
const searchOf = (filter: object) => 'search' in filter && typeof filter.search === 'string' ? filter.search : ''

/**
 * Filter und Suche einer Liste, angebunden an die Adresse ihrer Seite. Welche Filter es gibt,
 * legt der Aufrufer fest (Vorbild `useEventFilter`), auch ob es eine Suche gibt: Dann hat `F` das
 * Feld `search`. `filter` gilt sofort, die Adresse zieht nach und
 * ersetzt dabei den Verlaufseintrag. Ändert sich die Adresse von außen (Tipp auf den Tab der
 * Liste, Zurück), folgt der Filter ihr.
 *
 * Die Adresse wartet beim Tippen einer Suche und solange ein Filter-Sheet offen ist
 * (`sheetOpen`): Das Sheet hat einen eigenen Verlaufseintrag, der beim Schließen samt
 * seiner Adresse verschwindet. Verlässt man die Seite vorher, wird die Adresse nachgeholt.
 *
 * Jede Änderung beginnt die Liste oben, der Rand über ihr ist ihr `scroll-margin-top`.
 */
export function useListFilter<F extends object>(
  list: Readonly<ShallowRef<{ $el: HTMLElement } | null>>,
  { empty, parse, toQuery }: ListFilterOptions<F>,
) {
  const { path, query } = useRoute()
  const router = useRouter()

  const filter = shallowRef(parse(query)) as ShallowRef<F>

  const sheetOpen = ref(false)
  const searchOpened = ref(false)

  // Wann geschrieben wird, entscheidet `nextFilterAddress`, hier wird nur der Router angebunden.
  let state: FilterAddressState = initialFilterAddress
  let searchTimer: ReturnType<typeof setTimeout> | undefined

  function dispatch(event: FilterAddressEvent) {
    const step = nextFilterAddress(state, event)
    state = step.state
    step.effects.forEach(run)
  }

  function run(effect: FilterAddressEffect) {
    switch (effect.type) {
      case 'write':
        writeAddress(effect.revision)
        break
      case 'start-delay':
        clearTimeout(searchTimer)
        searchTimer = setTimeout(() => dispatch({ type: 'delay-over' }), SEARCH_DELAY)
        break
      case 'stop-delay':
        clearTimeout(searchTimer)
        break
      case 'adopt':
        filter.value = parse(router.currentRoute.value.query)
        searchOpened.value = false
        break
      case 'catch-up':
        catchUpAddress()
        break
    }
  }

  const address = () => router.resolve({ path, query: toQuery(filter.value) }).fullPath

  async function writeAddress(revision: number) {
    // Schließt das Sheet, weil man die Seite verlässt, gehört die Adresse schon einer anderen.
    if (router.currentRoute.value.path !== path) return
    const fullPath = address()
    dispatch({ type: 'write-start', address: fullPath })
    try {
      await router.replace(fullPath)
    }
    finally {
      dispatch({
        type: 'write-end',
        address: fullPath,
        revision,
        arrived: router.currentRoute.value.fullPath === fullPath,
      })
    }
  }

  /** Direkt im Verlauf, denn `router.replace` bräche den Seitenwechsel ab. */
  function catchUpAddress() {
    const { history } = router.options
    // Bei Zurück und Vorwärts steht der Browser schon auf dem Eintrag der anderen Seite.
    if (router.resolve(history.location).path === path) history.replace(address())
  }

  // Läuft das Zurück des Sheets noch, hält `sheet-history` den Router so lange auf.
  watch(sheetOpen, open => dispatch({ type: 'sheet', open }))

  async function change(next: F) {
    const search = searchOf(next)
    const typing = !!search && search !== searchOf(filter.value)
    // Der Browser hält sonst eine sichtbare Zeile an ihrem Platz und verschiebt damit den Listenanfang.
    const { style } = document.documentElement
    style.overflowAnchor = 'none'
    filter.value = next
    dispatch({ type: 'change', typing })
    await nextTick()
    scrollToStart()
    requestAnimationFrame(() => requestAnimationFrame(() => {
      style.overflowAnchor = ''
    }))
  }

  /** Nur nach oben: Am Desktop bleibt die klebende Filterzeile so unter dem Mauszeiger stehen. */
  function scrollToStart() {
    const el = list.value?.$el
    if (el && el.getBoundingClientRect().top < Number.parseFloat(getComputedStyle(el).scrollMarginTop)) el.scrollIntoView()
  }

  /**
   * Suche für `AppTopBar`: `null` heißt Feld zu. Mit Suchbegriff ist es immer offen, auch bei
   * der Ankunft über die Adresse; leer bleibt es offen, bis man es schließt. Nur für Filter mit
   * dem Feld `search`.
   */
  const search = computed({
    get: () => searchOpened.value || searchOf(filter.value) ? searchOf(filter.value) : null,
    set: (value) => {
      searchOpened.value = value !== null
      if ((value ?? '') !== searchOf(filter.value)) change({ ...filter.value, search: value ?? '' })
    },
  })

  /** Setzt Filter und Suche zurück und schließt das Suchfeld. */
  function reset() {
    searchOpened.value = false
    change(empty)
  }

  function navigationOutcome(to: RouteLocationNormalized, failure: unknown): FilterNavigationOutcome {
    if (isNavigationFailure(failure, NavigationFailureType.cancelled)) return 'superseded'
    // „Dupliziert“ heißt: Tipp auf den Tab der Liste, obwohl man schon dort ist.
    if (failure && !isNavigationFailure(failure, NavigationFailureType.duplicated)) return 'failed'
    return to.path === path ? 'here' : 'elsewhere'
  }

  const stopListening: (() => void)[] = []
  // Erst nach dem Einhängen: So läuft das Nachholen nach `sheet-history`, das vorher den Eintrag
  // eines offenen Sheets abräumt.
  onMounted(() => stopListening.push(
    router.beforeEach(to => dispatch({ type: 'navigation-start', address: to.fullPath })),
    router.beforeResolve((to) => {
      if (to.path !== path) dispatch({ type: 'leave' })
    }),
    router.onError((_error, to) => dispatch({ type: 'navigation-end', address: to.fullPath, outcome: 'failed' })),
    router.afterEach(async (to, from, failure) => {
      const outcome = navigationOutcome(to, failure)
      const fromOutside = to.fullPath !== state.writing
      dispatch({ type: 'navigation-end', address: to.fullPath, outcome })
      // Beim Wechsel von einer anderen Seite setzt der Router die Scroll-Position.
      if (!fromOutside || outcome !== 'here' || from.path !== path) return
      await nextTick()
      window.scrollTo(0, 0)
    }),
  ))
  onBeforeUnmount(() => {
    clearTimeout(searchTimer)
    stopListening.forEach(stop => stop())
  })

  return { filter: computed(() => filter.value), change, reset, search, sheetOpen }
}
