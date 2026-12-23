import type { RoomSlug } from '../types/threads'
import { compactQuery, readQueryName, writeQueryName, type QueryValue } from './filter-query'

/** Wonach sich die Beiträge-Liste einschränken lässt. */
export interface ThreadFilter {
  room: RoomSlug | null
  /** Verlangt `useListFilter`. Bis zur Suche (#355) immer leer. */
  search: string
}

export const emptyThreadFilter: Readonly<ThreadFilter> = { room: null, search: '' }

/** Tipp auf einen Raum: wählt ihn oder hebt ihn auf. */
export function toggleThreadRoom(filter: ThreadFilter, room: RoomSlug): ThreadFilter {
  return { ...filter, room: filter.room === room ? null : room }
}

/** Einträge im gewählten Raum, in unveränderter Reihenfolge. Event-Threads liegen im Raum ihrer Event-Art. */
export function filterThreads<T extends { roomSlug: RoomSlug }>(threads: readonly T[], { room }: ThreadFilter): T[] {
  return threads.filter(thread => !room || thread.roomSlug === room)
}

// ─── Adresse ──────────────────────────────────────────────────────────────────

/** Wert in der Adresse → Raum. */
const ROOM_NAMES = {
  ankuendigungen: 'announcements',
  training: 'training',
  team: 'team',
  races: 'races',
  social: 'social',
} as const satisfies Record<string, RoomSlug>

/** Filter aus den Query-Parametern der Adresse. Unbekanntes entfällt. */
export function parseThreadFilter(query: Record<string, QueryValue>): ThreadFilter {
  return { ...emptyThreadFilter, room: readQueryName(ROOM_NAMES, query.raum) }
}

/** Query-Parameter zum Filter, nur für das, was gesetzt ist. Gegenstück zu `parseThreadFilter`. */
export function threadFilterQuery(filter: ThreadFilter): Record<string, string> {
  return compactQuery({ raum: writeQueryName(ROOM_NAMES, filter.room) })
}
