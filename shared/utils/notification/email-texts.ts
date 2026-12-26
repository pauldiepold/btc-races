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

/** Für alle, die starten: Die Frage vor dem Meldeschluss verlangt keine Antwort. */
export const NOTHING_TO_DO_TEXT = 'Du startest? Dann musst du nichts tun.'

/** Event-Art am Anfang eines Satzes: „Der Wettkampf“, „Das Training“. */
export function eventTypeSubject(type: EventType): string {
  const { label, grammaticalGender } = eventTypeCapabilities[type]
  return `${grammaticalGender === 'm' ? 'Der' : 'Das'} ${label}`
}

/** Event-Art als Objekt eines Satzes: „den Wettkampf“, „das Training“. */
export function eventTypeObject(type: EventType): string {
  const { label, grammaticalGender } = eventTypeCapabilities[type]
  return `${grammaticalGender === 'm' ? 'den' : 'das'} ${label}`
}

/** Wer das Event abgesagt hat. Ohne Person der LADV-Abgleich, bei anderen Events gibt es sie nicht mehr. */
export function eventCanceledText(type: EventType, personName: string | undefined): string {
  if (personName) return `${personName} hat ${eventTypeObject(type)} abgesagt.`
  const event = lowerFirst(eventTypeSubject(type))
  return isFromLadv(type) ? `laut LADV wurde ${event} abgesagt.` : `${event} wurde abgesagt.`
}

/** Wer was am Event geändert hat, ohne Person wie bei der Absage. */
export function eventChangedText(type: EventType, personName: string | undefined, fields: (keyof typeof CHANGED_FIELDS)[]): string {
  if (personName) return `${personName} hat ${changedFieldsText(fields)} geändert.`
  return isFromLadv(type) ? 'laut LADV gibt es Änderungen.' : `${lowerFirst(eventTypeSubject(type))} wurde geändert.`
}

const isFromLadv = (type: EventType) => eventTypeCapabilities[type].source === 'ladv'
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

const CHANGED_FIELDS = { date: 'das Datum', startTime: 'die Uhrzeit', location: 'den Ort' }

/** „die Uhrzeit und den Ort“ */
export function changedFieldsText(fields: (keyof typeof CHANGED_FIELDS)[]): string {
  const names = fields.map(field => CHANGED_FIELDS[field])
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0] ?? 'das Event'
}
