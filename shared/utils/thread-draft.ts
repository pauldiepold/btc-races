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

/** Das Formular samt dem, was es über seinen Entwurf weiß. */
export interface DraftForm {
  values: ThreadFormValues
  /** Stand, von dem die Eingabe ausging. `null`, solange der Beitrag noch nicht geladen ist. */
  base: ThreadText | null
  /** Zeitpunkt in der Zeile über den Feldern (ISO), `null` ohne diese Zeile. */
  shownAt: string | null
}

const textOf = ({ title, body }: ThreadText): ThreadText => ({ title, body })

// In den folgenden Funktionen ist `saved` der Ausgangszustand: beim Bearbeiten der gespeicherte
// Stand, beim Schreiben ein leeres Formular. Solange die Eingabe dasselbe sagt, gibt es keinen Entwurf.

/** Ohne eigene Eingabe. */
export function freshForm(saved: ThreadFormValues): DraftForm {
  return { values: { ...saved }, base: textOf(saved), shownAt: null }
}

/** Der gespeicherte Stand ist da oder hat sich geändert: Die Eingabe folgt ihm nur, wenn dabei nichts verloren geht. */
export function followSaved(form: DraftForm, saved: ThreadFormValues, now: Date): DraftForm {
  const { values, base } = form
  if (base && isSameThreadText(base, saved)) return form
  if (!base || isSameThreadText(values, base) || isSameThreadText(values, saved)) return freshForm(saved)
  return { ...form, shownAt: form.shownAt ?? now.toISOString() }
}

/** Setzt einen Entwurf vom Gerät ein, sofern er etwas anderes sagt als der gespeicherte Stand. */
export function resumeDraft(form: DraftForm, draft: ThreadDraft, saved: ThreadFormValues, role: UserRole | undefined): DraftForm {
  const values = restoreDraft(draft, saved, role)
  return values ? { values, base: draft.base ?? form.base, shownAt: draft.savedAt } : form
}

/** Nach jeder Eingabe. `draft` gehört aufs Gerät; bei `null` ist dort keiner mehr nötig. */
export function recordInput(
  form: DraftForm,
  saved: ThreadFormValues,
  { isNew, now }: { isNew: boolean, now: Date },
): { form: DraftForm, draft: ThreadDraft | null } {
  // Ein Raum allein ist noch kein Entwurf.
  if (isSameThreadText(form.values, saved)) return { form: { ...form, base: textOf(saved) }, draft: null }
  return { form, draft: { ...form.values, savedAt: now.toISOString(), base: isNew ? null : form.base } }
}

/**
 * Laufende Sendungen je Entwurf. Sie überdauern die Seite, von der sie ausgingen: Öffnet man das
 * Formular währenddessen wieder, darf derselbe Text nicht noch einmal hinausgehen.
 */
export function createPendingSends() {
  const outcomes = new Map<string, Promise<boolean>>()
  return {
    /** `true`, sobald die laufende Sendung geklappt hat, `false`, wenn nicht. `null`, wenn keine läuft. */
    outcome: (key: string): Promise<boolean> | null => outcomes.get(key) ?? null,

    async run<T>(key: string, request: () => Promise<T>): Promise<T> {
      if (outcomes.has(key)) throw new Error('Dieser Entwurf wird schon gesendet')
      const response = request()
      outcomes.set(key, response.then(() => true, () => false))
      try {
        return await response
      }
      finally {
        outcomes.delete(key)
      }
    },
  }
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
