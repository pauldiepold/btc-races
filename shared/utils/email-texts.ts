import { eventTypeCapabilities } from './event-types/capabilities'
import type { EventType } from './registration'

/** „Hallo Mara,“ zu Beginn des ersten Satzes, ohne Namen „Hallo,“. */
export function emailGreeting(firstName: string | undefined): string {
  return firstName ? `Hallo ${firstName},` : 'Hallo,'
}

/** Event-Art als Objekt eines Satzes: „den Wettkampf“, „ein Training“. */
export function eventTypeObject(type: EventType, article: 'definite' | 'indefinite'): string {
  const { label, grammaticalGender } = eventTypeCapabilities[type]
  const masculine = grammaticalGender === 'm'
  if (article === 'definite') return `${masculine ? 'den' : 'das'} ${label}`
  return `${masculine ? 'einen' : 'ein'} ${label}`
}

const CHANGED_FIELDS = { date: 'das Datum', startTime: 'die Uhrzeit', location: 'den Ort' }

/** „die Uhrzeit und den Ort“ */
export function changedFieldsText(fields: (keyof typeof CHANGED_FIELDS)[]): string {
  const names = fields.map(field => CHANGED_FIELDS[field])
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0] ?? 'das Event'
}

export function registeredCountText(count: number): string {
  if (count === 0) return 'Bisher ist niemand angemeldet.'
  return count === 1 ? 'Bisher ist 1 Person angemeldet.' : `Bisher sind ${count} Personen angemeldet.`
}
