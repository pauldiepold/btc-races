import { eventTypeCapabilities } from '../event/event-types/capabilities'
import type { EventType } from '../registration/registration'

/** „Hallo Mara,“ zu Beginn des ersten Satzes, ohne Namen „Hallo,“. */
export function emailGreeting(firstName: string | undefined): string {
  return firstName ? `Hallo ${firstName},` : 'Hallo,'
}

/** Bitte vor dem Meldeschluss samt Folge, gleich in E-Mail und Push. `deadline`: „12. März“. */
export function cancelInTimeText(deadline: string): string {
  return `Wenn du doch nicht startest, melde dich bitte bis zum ${deadline} ab. Danach zahlt der Verein das Startgeld auch ohne deinen Start.`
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
