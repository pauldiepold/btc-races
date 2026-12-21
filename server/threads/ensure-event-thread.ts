import { ThreadError } from './errors'
import { eventTypeToRoom } from './event-mapping'
import {
  findEventById,
  findThreadByEventId,
  insertEventThreadIfAbsent,
  type AppDb,
} from './persistence'

export type EnsureEventThreadInput = {
  eventId: number
}

export type EnsureEventThreadDeps = {
  db: AppDb
}

export type EnsureEventThreadResult = {
  id: number
}

/**
 * Stellt sicher, dass ein Event genau einen Event-Thread besitzt. Idempotent,
 * auch bei parallelen Erst-Aufrufen: existiert der Thread schon, wird seine ID
 * zurückgegeben.
 *
 * Event-Threads haben keinen Titel/Body (Titel = Event-Name, abgeleitet); der
 * Sort-Key `lastActivityAt` startet auf dem Event-Erstelldatum.
 */
export async function ensureEventThread(
  input: EnsureEventThreadInput,
  deps: EnsureEventThreadDeps,
): Promise<EnsureEventThreadResult> {
  const existing = await findThreadByEventId(deps.db, input.eventId)
  if (existing) return { id: existing.id }

  const event = await findEventById(deps.db, input.eventId)
  if (!event) throw new ThreadError('event_not_found')

  const row = await insertEventThreadIfAbsent(deps.db, {
    roomSlug: eventTypeToRoom(event.type),
    title: null,
    body: null,
    eventId: event.id,
    lastActivityAt: event.createdAt,
    createdBy: event.createdBy ?? null,
  })
  if (row) return { id: row.id }

  // Paralleler Erst-Aufruf hat den Thread zwischen Lookup und Insert angelegt.
  const winner = await findThreadByEventId(deps.db, input.eventId)
  if (!winner) throw new ThreadError('thread_not_found')
  return { id: winner.id }
}
