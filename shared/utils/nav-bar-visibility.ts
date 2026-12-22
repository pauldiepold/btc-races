export interface NavBarState {
  visible: boolean
  /**
   * Bezugspunkt für die aufsummierte Bewegung: höchster Punkt, solange die
   * Navigation sichtbar ist, tiefster, solange sie ausgeblendet ist. `null`:
   * Die nächste Scroll-Position wird übernommen, ohne umzuschalten.
   */
  anchorY: number | null
  /** Fokus in einem Eingabefeld (Bildschirmtastatur offen). */
  inputFocused: boolean
  /** Tastaturfokus in der Navigation selbst. */
  navFocused: boolean
}

export type NavBarEvent
  = | {
    type: 'scroll'
    /** Rohe Scroll-Position, beim Nachfedern auch negativ oder größer als `maxY`. */
    y: number
    /** Größte echte Scroll-Position der Seite. */
    maxY: number
  }
  | { type: 'route-change' }
  | { type: 'focus-in' }
  | { type: 'focus-out' }
  | { type: 'nav-focus-in' }
  | { type: 'nav-focus-out' }

/** Erst eine Bewegung von mehr als so vielen px schaltet um, aufsummiert über Scroll-Events. */
export const NAV_BAR_THRESHOLD = 6
/** Oberhalb dieser Scroll-Position wird nicht ausgeblendet. */
export const NAV_BAR_MIN_HIDE_Y = 24

export const initialNavBarState: Readonly<NavBarState> = {
  visible: true,
  anchorY: null,
  inputFocused: false,
  navFocused: false,
}

/** Zustand + Ereignis → neuer Zustand. Fokus hat Vorrang vor Scrollen und Routenwechsel. */
export function nextNavBarVisibility(state: NavBarState, event: NavBarEvent): NavBarState {
  switch (event.type) {
    case 'focus-in':
      return { ...state, visible: false, inputFocused: true }
    case 'focus-out':
      return { ...state, visible: true, inputFocused: false }
    case 'nav-focus-in':
      return { ...state, visible: true, navFocused: true }
    case 'nav-focus-out':
      return { ...state, navFocused: false }
    case 'route-change':
      // Danach springt die Seite nach oben oder an die gemerkte Stelle: keine Bewegung des Nutzers.
      return { ...state, visible: !state.inputFocused, anchorY: null }
    case 'scroll':
      return afterScroll(state, event.y, event.maxY)
  }
}

function afterScroll(state: NavBarState, rawY: number, rawMaxY: number): NavBarState {
  // Nachfedern liegt außerhalb des echten Scrollbereichs und zählt nicht als Bewegung.
  const maxY = Math.max(0, rawMaxY)
  const y = Math.min(Math.max(0, rawY), maxY)

  if (state.inputFocused || state.navFocused) return { ...state, anchorY: y }
  if (y === 0) return { ...state, visible: true, anchorY: 0 }

  // Schrumpft die Seite, schiebt der Browser die Position nach oben: Bezugspunkt mitnehmen.
  const previousAnchorY = Math.min(state.anchorY ?? y, maxY)

  if (state.visible) {
    const anchorY = Math.min(previousAnchorY, y)
    const hide = y >= NAV_BAR_MIN_HIDE_Y && y - anchorY > NAV_BAR_THRESHOLD
    return hide ? { ...state, visible: false, anchorY: y } : { ...state, anchorY }
  }

  const anchorY = Math.max(previousAnchorY, y)
  const show = anchorY - y > NAV_BAR_THRESHOLD
  return show ? { ...state, visible: true, anchorY: y } : { ...state, anchorY }
}
