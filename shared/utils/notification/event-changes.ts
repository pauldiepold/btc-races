import { formatEventDay } from '../event/events'

export type EventChangedField = 'date' | 'startTime' | 'location'

/** Eine Terminänderung, wie sie im Auftrag steht. `null`: vorher oder nachher nicht angegeben. */
export interface EventChange {
  field: EventChangedField
  before: string | null
  after: string | null
}

const FIELDS: Record<EventChangedField, { label: string, changed: string, object: string }> = {
  date: { label: 'Datum', changed: 'Neues Datum', object: 'das Datum' },
  startTime: { label: 'Uhrzeit', changed: 'Neue Uhrzeit', object: 'die Uhrzeit' },
  location: { label: 'Ort', changed: 'Neuer Ort', object: 'den Ort' },
}

/** „Datum“, „Uhrzeit“, „Ort“ */
export function eventFieldLabel(field: EventChangedField): string {
  return FIELDS[field].label
}

/** Wert zum Anzeigen, `null` ohne Angabe. */
export function eventChangeValue(field: EventChangedField, value: string | null): string | null {
  if (!value) return null
  // Uhrzeiten auch als „18:30:00“
  if (field === 'startTime') return value.match(/^\d{2}:\d{2}/)?.[0] ?? value
  // Kommt fertig formatiert an. Nur Aufträge von vor #386 enthalten noch das Kalenderdatum.
  if (field === 'date' && /^\d{4}-\d{2}-\d{2}/.test(value)) return formatEventDay(value.slice(0, 10)) ?? value
  return value
}

/** Überschrift: „Neue Uhrzeit“, „Neues Datum und neuer Ort“. `null`, wenn sich nichts geändert hat. */
export function eventChangesTitle(changes: readonly EventChange[]): string | null {
  const [first, ...others] = namedChanges(changes).map(({ field, after }) => after ? FIELDS[field].changed : `${FIELDS[field].label} entfällt`)
  if (!first) return null
  const names = [first, ...others.map(name => name.replace(/^Neu/, 'neu'))]
  return joinWithAnd(names)
}

/** Was geändert wurde, als Objekt eines Satzes: „die Uhrzeit und den Ort“ */
export function changedFieldsText(changes: readonly Pick<EventChange, 'field'>[]): string {
  return changes.length ? joinWithAnd(changes.map(({ field }) => FIELDS[field].object)) : 'das Event'
}

function joinWithAnd(names: readonly string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names.join()
}

/** Anfang des Betreffs: wie die Überschrift, bei einer einzigen neuen Angabe mit ihr: „Neue Uhrzeit 18:30“. */
export function eventChangesSubject(changes: readonly EventChange[]): string | null {
  const title = eventChangesTitle(changes)
  const [change, ...others] = namedChanges(changes)
  const value = change && !others.length && eventChangeValue(change.field, change.after)
  return value ? `${title} ${value}` : title
}

/** Je Änderung eine Zeile: „Neue Uhrzeit: 18:30 statt 18:00“ */
export function eventChangeLines(changes: readonly EventChange[]): string[] {
  return changes.map(({ field, ...values }) => {
    const before = eventChangeValue(field, values.before)
    const after = eventChangeValue(field, values.after)
    if (!after) return `${FIELDS[field].label} entfällt${before ? ` (bisher ${before})` : ''}`
    return `${FIELDS[field].changed}: ${after}${before ? ` statt ${before}` : ''}`
  })
}

/** Neue Angaben sind wichtiger als entfallene: Ein mehrtägiges Event verliert mit dem neuen Datum auch die Uhrzeit. */
function namedChanges(changes: readonly EventChange[]): readonly EventChange[] {
  const withValue = changes.filter(({ after }) => after)
  return withValue.length ? withValue : changes
}
