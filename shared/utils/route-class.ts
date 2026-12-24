/** Erste Pfad-Segmente mit eigener Seite — alles andere auf oberster Ebene ist eine Event-Detailseite (`/:id`). */
export const RESERVED_SEGMENTS = [
  'anmeldungen',
  'anmeldung-bestaetigt',
  'admin',
  'beitraege',
  'events',
  'installieren',
  'link-gesendet',
  'login',
  'profil',
  'superuser',
] as const

/** Kommentar-Seite unterhalb eines Events (`/:id/kommentare`). */
export const EVENT_COMMENTS_SEGMENT = 'kommentare'

/** Seite der vergangenen Events. */
export const PAST_EVENTS_PATH = '/events/vergangen'

/** Seite der eigenen vergangenen Anmeldungen. */
export const PAST_REGISTRATIONS_PATH = '/anmeldungen/vergangen'

/** Seite zum Schreiben eines Beitrags. */
export const WRITE_THREAD_PATH = '/beitraege/neu'

/** Seite zum Bearbeiten unterhalb eines Beitrags (`/beitraege/:id/bearbeiten`). */
export const EDIT_THREAD_SEGMENT = 'bearbeiten'

export type ReservedSegment = (typeof RESERVED_SEGMENTS)[number]

export type RouteClass
  = | { kind: 'home' }
    | { kind: 'event-detail' }
    | { kind: 'event-comments' }
    | { kind: 'reserved', segment: ReservedSegment, depth: number }
    | { kind: 'unknown' }

const RESERVED = new Set<string>(RESERVED_SEGMENTS)

/** Einzige Quelle für die Pfad-Klassifikation (Query, Hash und Trailing Slash werden ignoriert). */
export function classifyPath(path: string): RouteClass {
  const clean = path.split(/[?#]/)[0] ?? ''
  const segments = clean.split('/').filter(Boolean)
  const first = segments[0]
  if (!first) return { kind: 'home' }
  if (RESERVED.has(first)) return { kind: 'reserved', segment: first as ReservedSegment, depth: segments.length }
  if (segments.length === 1) return { kind: 'event-detail' }
  if (segments.length === 2 && segments[1] === EVENT_COMMENTS_SEGMENT) return { kind: 'event-comments' }
  return { kind: 'unknown' }
}
