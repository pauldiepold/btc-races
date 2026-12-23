/**
 * Wann der Filter einer Liste in die Adresse kommt. Der Filter gilt sofort, die Adresse
 * zieht nach: beim Tippen einer Suche verzögert, bei offenem Filter-Sheet nach dem Schließen,
 * und nie, solange eine andere Navigation läuft, denn das Schreiben bräche sie ab.
 *
 * Adressen sind hier nur zum Vergleichen da. Router und Timer bindet `useListFilter` an.
 */
export interface FilterAddressState {
  /** Der Filter ist der Adresse voraus. */
  unwritten: boolean
  /** Zählt die Änderungen: Ein Buchstabe kann das Schreiben überholen. */
  revision: number
  /** Adresse, die gerade geschrieben wird: Sie kommt nicht von außen. */
  writing: string | null
  /** Eine Navigation von außen läuft. */
  navigating: boolean
  sheetOpen: boolean
}

export type FilterAddressEvent
  /** Der Filter hat sich geändert; `typing`: durch einen Buchstaben in der Suche. */
  = | { type: 'change', typing: boolean }
    | { type: 'delay-over' }
    | { type: 'sheet', open: boolean }
    | { type: 'write-start', address: string }
    /** `arrived`: Die Adresse steht jetzt da. Ein Tipp auf eine Zeile kann das Schreiben abbrechen. */
    | { type: 'write-end', address: string, revision: number, arrived: boolean }
    | { type: 'navigation-start', address: string }
    | { type: 'navigation-end', address: string, outcome: FilterNavigationOutcome }
    /** Gleich kommt eine andere Seite. */
    | { type: 'leave' }

/**
 * `here`: auf der Seite der Liste, auch ohne Ortswechsel (Tipp auf ihren Tab). `elsewhere`: auf einer
 * anderen. `superseded`: Eine neuere Navigation läuft schon und meldet sich selbst.
 */
export type FilterNavigationOutcome = 'here' | 'elsewhere' | 'failed' | 'superseded'

export type FilterAddressEffect
  /** Filter in die Adresse schreiben und mit `write-start` und `write-end` melden. */
  = | { type: 'write', revision: number }
    /** `delay-over` nach der Verzögerung melden. Eine laufende beginnt von vorn. */
    | { type: 'start-delay' }
    | { type: 'stop-delay' }
    /** Filter aus der Adresse übernehmen. */
    | { type: 'adopt' }
    /** Adresse sofort nachholen, ohne den Seitenwechsel abzubrechen. */
    | { type: 'catch-up' }

export interface FilterAddressStep {
  state: FilterAddressState
  effects: FilterAddressEffect[]
}

export const initialFilterAddress: Readonly<FilterAddressState> = {
  unwritten: false,
  revision: 0,
  writing: null,
  navigating: false,
  sheetOpen: false,
}

/** Zustand + Ereignis → neuer Zustand und was an Adresse, Filter und Timer zu tun ist. */
export function nextFilterAddress(state: FilterAddressState, event: FilterAddressEvent): FilterAddressStep {
  switch (event.type) {
    case 'change': {
      const changed = { ...state, unwritten: true, revision: state.revision + 1 }
      return event.typing ? { state: changed, effects: [{ type: 'start-delay' }] } : write(changed)
    }
    case 'delay-over':
      return write(state)
    case 'sheet':
      return write({ ...state, sheetOpen: event.open })
    case 'write-start':
      return { state: { ...state, writing: event.address }, effects: [] }
    case 'write-end': {
      const upToDate = event.arrived && event.revision === state.revision
      return {
        state: {
          ...state,
          writing: state.writing === event.address ? null : state.writing,
          unwritten: state.unwritten && !upToDate,
        },
        effects: [],
      }
    }
    case 'navigation-start':
      return { state: { ...state, navigating: event.address !== state.writing }, effects: [] }
    case 'navigation-end': {
      if (event.address === state.writing || event.outcome === 'superseded') return { state, effects: [] }
      const arrived = { ...state, navigating: false }
      if (event.outcome === 'failed') return write(arrived)
      if (event.outcome === 'elsewhere') return { state: arrived, effects: [] }
      return { state: { ...arrived, unwritten: false }, effects: [{ type: 'stop-delay' }, { type: 'adopt' }] }
    }
    case 'leave':
      return { state, effects: state.unwritten ? [{ type: 'catch-up' }] : [] }
  }
}

/** Schreibt, was noch fehlt, sofern gerade nichts dagegen spricht. */
function write(state: FilterAddressState): FilterAddressStep {
  const effects: FilterAddressEffect[] = [{ type: 'stop-delay' }]
  if (state.unwritten && !state.sheetOpen && !state.navigating) effects.push({ type: 'write', revision: state.revision })
  return { state, effects }
}
