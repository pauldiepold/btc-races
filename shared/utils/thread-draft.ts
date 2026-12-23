import { ROOM_SLUGS } from '../types/threads'
import { dayMonthLabel, timeLabel, withYear } from './calendar-day'
import { berlinDay, daysUntilDeadline } from './deadlines'
import { isSameThreadText, preselectedRoom, type ThreadFormValues, type ThreadText } from './thread-form'
import type { UserRole } from './thread-rules'

/** Entwurf auf dem Gerät (Glossar). */
export interface ThreadDraft extends ThreadFormValues {
  /** Zeitpunkt der letzten Eingabe (ISO). */
  savedAt: string
  /** Beim Bearbeiten: der gespeicherte Stand, von dem der Entwurf ausging. */
  base: ThreadText | null
}

const KEY_PREFIX = 'thread-draft:'

/** Ablage je Mitglied, getrennt für „neu“ und je bearbeitetem Beitrag. */
export function draftKey(userId: number, threadId?: string): string {
  return `${KEY_PREFIX}${userId}:${threadId ?? 'new'}`
}

/** `false`, wenn das Gerät nichts mehr speichert (Speicher voll). */
export function writeDraft(storage: Storage, key: string, draft: ThreadDraft): boolean {
  try {
    storage.setItem(key, JSON.stringify(draft))
    return true
  }
  catch {
    return false
  }
}

function hasThreadText<T extends Partial<ThreadText>>(value: T | null): value is T & ThreadText {
  return typeof value?.title === 'string' && typeof value.body === 'string'
}

/** `null` ohne Entwurf und bei einem unlesbaren. Einen unbekannten Raum verwirft es, den Text nicht. */
export function readDraft(storage: Storage, key: string): ThreadDraft | null {
  let stored: Partial<ThreadDraft> | null
  try {
    stored = JSON.parse(storage.getItem(key) ?? 'null')
  }
  catch {
    return null
  }
  if (!hasThreadText(stored) || Number.isNaN(Date.parse(stored.savedAt ?? ''))) return null
  if (stored.base && !hasThreadText(stored.base)) return null
  return {
    savedAt: stored.savedAt!,
    roomSlug: ROOM_SLUGS.find(slug => slug === stored.roomSlug) ?? null,
    title: stored.title,
    body: stored.body,
    base: stored.base ?? null,
  }
}

export function removeDraft(storage: Storage, key: string) {
  storage.removeItem(key)
}

/** Alle Entwürfe auf dem Gerät, beim Ausloggen. */
export function clearDrafts(storage: Storage) {
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
  for (const key of keys) {
    if (key?.startsWith(KEY_PREFIX)) storage.removeItem(key)
  }
}

/**
 * Werte für das Formular. `start` ist der Ausgangszustand ohne Entwurf: der gefilterte Raum bzw.
 * beim Bearbeiten der gespeicherte Stand, dessen Raum feststeht. `null`, wenn der Entwurf nichts
 * anderes enthält.
 */
export function restoreDraft(draft: ThreadDraft, start: ThreadFormValues, role: UserRole | undefined): ThreadFormValues | null {
  if (isSameThreadText(draft, start)) return null
  const keepsRoom = draft.base || !draft.roomSlug
  return {
    roomSlug: keepsRoom ? start.roomSlug : preselectedRoom(draft.roomSlug, role),
    title: draft.title,
    body: draft.body,
  }
}

/** Wurde der Beitrag seit dem Entwurf geändert? */
export function isDraftOutdated(base: ThreadText | null, saved: ThreadText): boolean {
  return !!base && !isSameThreadText(base, saved)
}

/** „Entwurf von gestern, 21:14“, „Entwurf vom 5. Mai, 21:14“, in Berliner Zeit. */
export function draftLabel(savedAt: string, now: Date): string {
  const at = new Date(savedAt)
  const daysAgo = -daysUntilDeadline(at, now)!
  const day = daysAgo <= 0
    ? 'von heute'
    : daysAgo === 1 ? 'von gestern' : `vom ${withYear(dayMonthLabel(at), berlinDay(at), now)}`
  return `Entwurf ${day}, ${timeLabel(at)}`
}
