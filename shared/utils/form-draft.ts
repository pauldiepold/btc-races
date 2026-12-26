import { dayMonthLabel, timeLabel, withYear } from './calendar-day'
import { berlinDay, daysUntilDeadline } from './event/deadlines'

/** Was es als Entwurf gibt (Glossar), zugleich der Anfang der Schlüssel auf dem Gerät. */
const DRAFT_KINDS = ['thread', 'event'] as const
export type DraftKind = typeof DRAFT_KINDS[number]

const keyPrefix = (kind: DraftKind) => `${kind}-draft:`

/** Ablage je Mitglied und Gegenstand, etwa „neu“ oder die Id dessen, was bearbeitet wird. */
export function draftStorageKey(kind: DraftKind, userId: number, subject: string): string {
  return `${keyPrefix(kind)}${userId}:${subject}`
}

/** `false`, wenn das Gerät nichts mehr speichert (Speicher voll). */
export function writeDraft(storage: Storage, key: string, draft: { savedAt: string }): boolean {
  try {
    storage.setItem(key, JSON.stringify(draft))
    return true
  }
  catch {
    return false
  }
}

/** Was unter dem Schlüssel liegt. Nur `savedAt` ist geprüft, der Rest kann alt oder beschädigt sein. */
export function readStoredDraft<Draft extends { savedAt: string }>(
  storage: Storage,
  key: string,
): Partial<Draft> & { savedAt: string } | null {
  try {
    const stored = JSON.parse(storage.getItem(key) ?? 'null')
    return Number.isNaN(Date.parse(stored?.savedAt ?? '')) ? null : stored
  }
  catch {
    return null
  }
}

export function removeDraft(storage: Storage, key: string) {
  storage.removeItem(key)
}

/** Alle Entwürfe auf dem Gerät, beim Ausloggen. */
export function clearDrafts(storage: Storage) {
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
  for (const key of keys) {
    if (DRAFT_KINDS.some(kind => key?.startsWith(keyPrefix(kind)))) storage.removeItem(key!)
  }
}

/** Das Formular samt dem, was es über seinen Entwurf weiß. */
export interface DraftState<Values, Base = Values> {
  values: Values
  /** Stand, von dem die Eingabe ausging. `null`, solange er noch nicht geladen ist. */
  base: Base | null
  /** Zeitpunkt in der Zeile über den Feldern (ISO), `null` ohne diese Zeile. */
  shownAt: string | null
}

/**
 * Was ein Formular über seine Felder weiß, damit `useFormDraft` seinen Entwurf führen kann.
 * `saved` ist überall der Ausgangszustand: beim Bearbeiten der gespeicherte Stand, beim Erstellen
 * ein leeres Formular.
 */
export interface DraftRules<Values, Base, Draft extends { savedAt: string }> {
  /** Formular, bevor der Ausgangszustand da ist. */
  empty: () => Values
  /** Sagt die Eingabe dasselbe wie der Ausgangszustand, gibt es keinen Entwurf. */
  isSame: (values: Values, saved: Values) => boolean
  /** Ohne eigene Eingabe. */
  fresh: (saved: Values) => DraftState<Values, Base>
  /** Der Ausgangszustand ist da oder hat sich geändert. */
  follow: (form: DraftState<Values, Base>, saved: Values, now: Date) => DraftState<Values, Base>
  /** Entwurf vom Gerät, `null`, wenn keiner da oder er unlesbar ist. */
  read: (storage: Storage, key: string) => Draft | null
  /** Setzt einen Entwurf vom Gerät ein. */
  resume: (form: DraftState<Values, Base>, draft: Draft, saved: Values) => DraftState<Values, Base>
  /** Nach jeder Eingabe. `draft` gehört aufs Gerät; bei `null` ist dort keiner mehr nötig. */
  record: (form: DraftState<Values, Base>, saved: Values, now: Date) => { form: DraftState<Values, Base>, draft: Draft | null }
  /** Warnt, wenn sich der Stand seit dem Entwurf geändert hat. Fehlt sie, wird nie gewarnt. */
  isOutdated?: (base: Base | null, saved: Values) => boolean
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
