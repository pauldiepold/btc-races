export interface NavBarState {
  visible: boolean
  /** Letzte als „Bewegung“ gewertete Scroll-Position. */
  lastY: number
  inputFocused: boolean
}

export type NavBarEvent
  = | { type: 'scroll', y: number }
    | { type: 'route-change' }
    | { type: 'focus-in' }
    | { type: 'focus-out' }

/** Ab so vielen px Runterscrollen wird die Leiste ausgeblendet (gegen Flackern). */
export const NAV_BAR_HIDE_THRESHOLD = 10

export const initialNavBarState: NavBarState = { visible: true, lastY: 0, inputFocused: false }

/** Zustand + Ereignis → neuer Zustand. Fokus in einem Eingabefeld hat Vorrang vor allem anderen. */
export function nextNavBarVisibility(state: NavBarState, event: NavBarEvent): NavBarState {
  switch (event.type) {
    case 'focus-in':
      return { ...state, visible: false, inputFocused: true }
    case 'focus-out':
      return { ...state, visible: true, inputFocused: false }
    case 'route-change':
      return { visible: !state.inputFocused, lastY: 0, inputFocused: state.inputFocused }
    case 'scroll': {
      if (state.inputFocused) return { ...state, lastY: event.y }
      if (event.y <= 0) return { ...state, visible: true, lastY: event.y }
      const delta = event.y - state.lastY
      if (delta > NAV_BAR_HIDE_THRESHOLD) return { ...state, visible: false, lastY: event.y }
      if (delta < 0) return { ...state, visible: true, lastY: event.y }
      return state
    }
  }
}
