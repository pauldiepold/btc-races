/**
 * Verlaufs-Logik der Sheets: Jedes offene Sheet hat genau einen Eintrag im
 * Browser-Verlauf, damit „Zurück“ es schließt.
 *
 * Statt Öffnen und Schließen einzeln nachzubuchen, wird nach jedem Ereignis die
 * Zahl der offenen Sheets mit der Tiefe des aktuellen Eintrags verglichen und
 * angeglichen. So heilen auch übrig gebliebene Einträge (Neuladen, „Vorwärts“).
 */
export interface SheetHistoryState {
  /** Offene Sheets, unterstes zuerst. */
  sheets: readonly string[]
  /** Tiefe des aktuellen Eintrags: So viele Sheet-Einträge liegt er über der Seite. */
  depth: number
  /** Ein selbst ausgelöstes Zurück läuft noch; der Browser meldet es erst später. */
  traversing: boolean
  /**
   * Der Router braucht den Eintrag der Seite: Eine Navigation wird gerade
   * abgeschlossen, oder die App startet noch. So lange gibt es keine Sheet-Einträge.
   */
  navigating: boolean
}

export type SheetHistoryEvent
  /** App ist bereit, `depth` steht im vorgefundenen Eintrag. Vorher Geöffnetes wird nachgeholt. */
  = | { type: 'start', depth: number }
    | { type: 'open', id: string }
    | { type: 'close', id: string }
    /** `popstate`: Der Browser steht jetzt auf einem Eintrag mit dieser Tiefe. */
    | { type: 'pop', depth: number, samePage: boolean }
    /** Das selbst ausgelöste Zurück ist ausgeblieben. */
    | { type: 'traversal-lost' }
    | { type: 'navigation-start' }
    | { type: 'navigation-end', leavesPage: boolean }

export type SheetHistoryEffect
  /** Eintrag mit dieser Tiefe anlegen. */
  = | { type: 'push', depth: number }
    /** So viele Einträge zurückgehen; danach folgt ein `pop`. */
    | { type: 'back', steps: number }
    /** Den aktuellen Eintrag auf diese Tiefe umschreiben. */
    | { type: 'mark', depth: number }
    /** Diese Sheets schließen. */
    | { type: 'dismiss', ids: string[] }

export interface SheetHistoryStep {
  state: SheetHistoryState
  effects: SheetHistoryEffect[]
}

export const initialSheetHistory: Readonly<SheetHistoryState> = {
  sheets: [],
  depth: 0,
  traversing: false,
  navigating: true,
}

/** Zustand + Ereignis → neuer Zustand und was am Verlauf und an den Sheets zu tun ist. */
export function nextSheetHistory(state: SheetHistoryState, event: SheetHistoryEvent): SheetHistoryStep {
  switch (event.type) {
    case 'start':
      return align({ ...state, depth: event.depth, navigating: false })
    case 'open':
      if (state.sheets.includes(event.id)) return { state, effects: [] }
      return align({ ...state, sheets: [...state.sheets, event.id] })
    case 'close':
      return align({ ...state, sheets: state.sheets.filter(id => id !== event.id) })
    case 'pop': {
      const arrived = { ...state, depth: event.depth, traversing: false }
      if (!event.samePage) return keepLowest(arrived, 0)
      // Das eigene Zurück schließt nichts: Es räumt nur auf, was schon zu ist.
      return state.traversing ? align(arrived) : keepLowest(arrived, event.depth)
    }
    case 'traversal-lost': {
      if (!state.traversing) return { state, effects: [] }
      const depth = targetDepth(state)
      return { state: { ...state, traversing: false, depth }, effects: [{ type: 'mark', depth }] }
    }
    case 'navigation-start':
      return align({ ...state, navigating: true })
    case 'navigation-end': {
      const arrived = { ...state, navigating: false }
      return event.leavesPage ? keepLowest(arrived, 0) : align(arrived)
    }
  }
}

function targetDepth(state: SheetHistoryState) {
  return state.navigating ? 0 : state.sheets.length
}

/** Schließt alle Sheets über den untersten `count` und gleicht dann an. */
function keepLowest(state: SheetHistoryState, count: number): SheetHistoryStep {
  const ids = state.sheets.slice(count)
  const step = align({ ...state, sheets: state.sheets.slice(0, count) })
  return ids.length ? { ...step, effects: [{ type: 'dismiss', ids }, ...step.effects] } : step
}

/** Bringt den Verlauf auf die Zieltiefe. Läuft schon ein Zurück, folgt das nach dessen `pop`. */
function align(state: SheetHistoryState): SheetHistoryStep {
  if (state.traversing) return { state, effects: [] }
  const target = targetDepth(state)
  if (state.depth > target) {
    return { state: { ...state, traversing: true }, effects: [{ type: 'back', steps: state.depth - target }] }
  }
  const effects: SheetHistoryEffect[] = []
  for (let depth = state.depth + 1; depth <= target; depth++) effects.push({ type: 'push', depth })
  return { state: { ...state, depth: target }, effects }
}

/** Schlüssel im `history.state`. Vue Router lässt fremde Schlüssel stehen. */
export const SHEET_DEPTH_KEY = 'sheetDepth'

export function readSheetDepth(historyState: unknown): number {
  const depth = (historyState as Record<string, unknown> | null)?.[SHEET_DEPTH_KEY]
  return typeof depth === 'number' ? depth : 0
}

/**
 * Bleibt ein `popstate` auf derselben Seite, wechselt also nur zwischen der Seite
 * und ihren Sheet-Einträgen? Diese tragen denselben Router-State wie die Seite.
 */
export function isSamePagePop(
  historyState: unknown,
  page: { position: unknown, location: string },
): boolean {
  const entry = historyState as Record<string, unknown> | null
  if (!entry || entry.position !== page.position) return false
  return readSheetDepth(entry) > 0 || entry.current === page.location
}
