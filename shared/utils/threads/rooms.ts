import type { RoomSlug } from '~~/shared/types/threads'

/**
 * Ein Raum gruppiert Threads. Statisch im Code definiert, ohne Admin-UI.
 * Geteilt zwischen Server und Client (Filter, Labels, Vorauswahl).
 */
export type Room = {
  slug: RoomSlug
  title: string
  mandatory: boolean
}

/**
 * Die fünf Vereinsräume. Reihenfolge wie im Raum-Filter: Ankündigungen, je Event-Art ein Raum mit
 * Wort und Reihenfolge des Art-Filters der Events, am Ende alles ohne Event-Art. Die Slugs `races`
 * und `team` stammen von den früheren Namen und stehen so in der Datenbank.
 */
export const ROOMS: readonly Room[] = [
  { slug: 'announcements', title: 'Ankündigungen', mandatory: true },
  { slug: 'races', title: 'Wettkampf', mandatory: false },
  { slug: 'training', title: 'Training', mandatory: false },
  { slug: 'social', title: 'Social', mandatory: false },
  { slug: 'team', title: 'Sonstiges', mandatory: false },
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
