import type { RoomSlug } from '~~/shared/types/threads'

/** Aktor-Arten, die in einem Raum Beiträge anlegen dürfen (Spiegel zu `ActorKind` in `thread-rules.ts`). */
export type RoomCreatorRole = 'self' | 'admin'

/**
 * Ein Raum gruppiert Threads. Statisch im Code definiert, ohne Admin-UI.
 * Geteilt zwischen Server (Autorität für Anlage-Rechte) und Client (Filter, Labels, Vorauswahl).
 */
export type Room = {
  slug: RoomSlug
  title: string
  allowedCreatorRoles: RoomCreatorRole[]
  mandatory: boolean
}

/** Die fünf Vereinsräume. Reihenfolge wie im Raum-Filter. */
export const ROOMS: readonly Room[] = [
  { slug: 'announcements', title: 'Ankündigungen', allowedCreatorRoles: ['admin'], mandatory: true },
  { slug: 'training', title: 'Training', allowedCreatorRoles: ['self', 'admin'], mandatory: false },
  { slug: 'team', title: 'Team', allowedCreatorRoles: ['self', 'admin'], mandatory: false },
  { slug: 'races', title: 'Races', allowedCreatorRoles: ['self', 'admin'], mandatory: false },
  { slug: 'social', title: 'Social', allowedCreatorRoles: ['self', 'admin'], mandatory: false },
]

/** Beiträge in diesem Raum sind Ankündigungen (Glossar). Event-Threads liegen nie darin. */
export function isAnnouncementRoom(slug: RoomSlug): boolean {
  return slug === 'announcements'
}

/** Liefert die Raum-Konfiguration zu einem Slug, oder `undefined` bei unbekanntem Slug. */
export function getRoom(slug: string): Room | undefined {
  return ROOMS.find(room => room.slug === slug)
}

/** Anzeigename eines Raums; fällt bei unbekanntem Slug auf den Slug selbst zurück. */
export function roomTitle(slug: string): string {
  return getRoom(slug)?.title ?? slug
}
