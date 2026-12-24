import type { ShallowRef } from 'vue'
import { initialNavBarState, nextNavBarVisibility, type NavBarEvent, type NavBarState } from '~~/shared/utils/nav-bar-visibility'

const useNavBarState = () => useState<NavBarState>('nav-bar', () => ({ ...initialNavBarState }))

/**
 * Sichtbarkeit der mobilen Hauptnavigation. Lesend für alles, was sich mit ihr
 * bewegt. Gemessen wird nur an einer Stelle (`useNavBarTracking`): in `MobileNavBar`, für
 * Gäste in `EventLoginBar`. Ohne beide bleibt der Wert auf „sichtbar“.
 */
export function useNavBarVisibility() {
  const state = useNavBarState()
  return {
    visible: computed(() => state.value.visible),
    /** Fokus in einem Eingabefeld: Unten liegt dann die Bildschirmtastatur. */
    typing: computed(() => state.value.inputFocused),
  }
}

function isTextInput(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}

/** Speist Scroll-, Fokus- und Routen-Ereignisse in den geteilten Zustand ein. `nav` fehlt bei Gästen. */
export function useNavBarTracking(nav?: Readonly<ShallowRef<HTMLElement | null>>) {
  const route = useRoute()
  const state = useNavBarState()

  function dispatch(event: NavBarEvent) {
    state.value = nextNavBarVisibility(state.value, event)
  }

  const isInNav = (el: EventTarget | null) => el instanceof Node && !!nav?.value?.contains(el)

  const onScroll = () => dispatch({
    type: 'scroll',
    y: window.scrollY,
    // innerHeight statt clientHeight: folgt der ein- und ausfahrenden Safari-Leiste.
    maxY: document.documentElement.scrollHeight - window.innerHeight,
  })
  const onFocusIn = (e: FocusEvent) => {
    if (isTextInput(e.target)) dispatch({ type: 'focus-in' })
    // Nur Tastaturfokus: Ein Tipp fokussiert den Link auf Android auch, soll aber nichts festhalten.
    else if (isInNav(e.target) && (e.target as Element).matches(':focus-visible')) dispatch({ type: 'nav-focus-in' })
  }
  const onFocusOut = (e: FocusEvent) => {
    if (isTextInput(e.target)) dispatch({ type: 'focus-out' })
    else if (isInNav(e.target)) dispatch({ type: 'nav-focus-out' })
  }

  function onPageChange() {
    // Verschwindet das fokussierte Feld mit der alten Seite, meldet Safari kein `focusout`.
    if (!isTextInput(document.activeElement)) dispatch({ type: 'focus-out' })
    dispatch({ type: 'route-change' })
  }

  onMounted(() => {
    // Seiten ohne Navigation (Chat) hängen sie aus; danach gilt der alte Stand nicht mehr.
    onPageChange()
    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', onScroll)
    document.removeEventListener('focusin', onFocusIn)
    document.removeEventListener('focusout', onFocusOut)
    // Niemand misst mehr: Ein Feld, das mit der Seite verschwindet, gälte sonst weiter als fokussiert.
    state.value = { ...initialNavBarState }
  })

  watch(() => route.path, onPageChange)
}
