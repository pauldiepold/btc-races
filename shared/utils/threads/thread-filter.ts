import type { RoomSlug } from '../../types/threads'
import { compactQuery, firstQueryValue, readQueryName, writeQueryName, type QueryValue } from '../filter-query'
import { matchesThreadSearch, type SearchableThread } from './thread-search'

/** Wonach sich die Beiträge-Liste einschränken lässt. */
export interface ThreadFilter {
  room: RoomSlug | null
  search: string
}

export const emptyThreadFilter: Readonly<ThreadFilter> = { room: null, search: '' }

/** Tipp auf einen Raum: wählt ihn oder hebt ihn auf. */
export function toggleThreadRoom(filter: ThreadFilter, room: RoomSlug): ThreadFilter {
  return { ...filter, room: filter.room === room ? null : room }
}

/** Einträge, die zu Raum und Suche passen, in unveränderter Reihenfolge. Event-Threads liegen im Raum ihrer Event-Art. */
export function filterThreads<T extends SearchableThread & { roomSlug: RoomSlug }>(
  threads: readonly T[],
  { room, search }: ThreadFilter,
): T[] {
  return threads.filter(thread => (!room || thread.roomSlug === room) && matchesThreadSearch(thread, search))
}

// ─── Adresse ──────────────────────────────────────────────────────────────────

/** Wert in der Adresse → Raum. Geschrieben wird je Raum der erste Name, die früheren gelten für alte Links weiter. */
const ROOM_NAMES = {
  ankuendigungen: 'announcements',
  wettkampf: 'races',
  training: 'training',
  social: 'social',
  sonstiges: 'team',
  races: 'races',
  team: 'team',
} as const satisfies Record<string, RoomSlug>

/** Filter aus den Query-Parametern der Adresse. Unbekanntes entfällt. */
export function parseThreadFilter(query: Record<string, QueryValue>): ThreadFilter {
  return { room: readQueryName(ROOM_NAMES, query.raum), search: firstQueryValue(query.suche) ?? '' }
}

/** Query-Parameter zum Filter, nur für das, was gesetzt ist. Gegenstück zu `parseThreadFilter`. */
export function threadFilterQuery(filter: ThreadFilter): Record<string, string> {
  return compactQuery({ raum: writeQueryName(ROOM_NAMES, filter.room), suche: filter.search })
}
