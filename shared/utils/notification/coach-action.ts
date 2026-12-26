/** Was ein Coach an der Anmeldung eines Mitglieds getan hat, je Art der Nachricht darüber. */
export const COACH_ACTIONS = {
  admin_registered_member: ['registered', 'maybe', 'no'],
  admin_changed_member_registration: ['registered', 'canceled', 'maybe', 'no', 'note'],
  ladv_registered: ['reported', 'registered_and_reported'],
  ladv_canceled: ['withdrawn', 'canceled_and_withdrawn'],
} as const

type CoachNoticeType = keyof typeof COACH_ACTIONS

/** Art der Nachricht und was der Coach getan hat, als passendes Paar. */
export type CoachNotice<T extends CoachNoticeType = CoachNoticeType>
  = { [K in T]: { type: K, coachAction: (typeof COACH_ACTIONS)[K][number] } }[T]

/** `changed`: nur in Aufträgen von vor #512, die nicht sagen, was geändert wurde. */
export type CoachAction = CoachNotice['coachAction'] | 'changed'

/** Setzt die Präposition vor das Event: „ für „Sportfest““. Ohne Event bleibt es leer. */
type EventPhrase = (preposition: string) => string

const TEXTS: Record<CoachAction, { title: string, sentence: (event: EventPhrase) => string }> = {
  registered: { title: 'Du bist angemeldet', sentence: event => `hat dich${event('für')} angemeldet` },
  canceled: { title: 'Du bist abgemeldet', sentence: event => `hat dich${event('von')} abgemeldet` },
  maybe: { title: '„Vielleicht“ eingetragen', sentence: event => `hat für dich${event('bei')} „Vielleicht“ eingetragen` },
  no: { title: '„Nein“ eingetragen', sentence: event => `hat für dich${event('bei')} „Nein“ eingetragen` },
  note: { title: 'Notiz geändert', sentence: event => `hat die Notiz zu deiner Anmeldung${event('für')} geändert` },
  reported: { title: 'In LADV gemeldet', sentence: event => `hat dich${event('für')} in LADV gemeldet` },
  registered_and_reported: { title: 'Angemeldet und in LADV gemeldet', sentence: event => `hat dich${event('für')} angemeldet und in LADV gemeldet` },
  withdrawn: { title: 'LADV-Meldung zurückgezogen', sentence: event => `hat deine LADV-Meldung${event('für')} zurückgezogen` },
  canceled_and_withdrawn: { title: 'Abgemeldet, auch in LADV', sentence: event => `hat dich${event('von')} abgemeldet und deine LADV-Meldung zurückgezogen` },
  changed: { title: 'Anmeldung geändert', sentence: event => `hat deine Anmeldung${event('für')} geändert` },
}

/** Überschrift der E-Mail, Titel des Pushs und Anfang des Betreffs. */
export function coachActionTitle(action: CoachAction): string {
  return TEXTS[action].title
}

/** „Lena C. hat dich angemeldet.“, für die E-Mail: Das Event steht dort darunter. */
export function coachActionSentence(action: CoachAction, coachName: string): string {
  return `${coachName} ${TEXTS[action].sentence(() => '')}.`
}

/** „Lena C. hat dich für „Sportfest“ in LADV gemeldet: 100 m (M30)“, für den Push. */
export function coachActionPushBody(
  action: CoachAction,
  coachName: string,
  /** Mit Anführungszeichen, siehe `quotedEventName` */
  event: string,
  disciplines: readonly { label: string }[] = [],
): string {
  const sentence = `${coachName} ${TEXTS[action].sentence(preposition => ` ${preposition} ${event}`)}`
  return disciplines.length ? `${sentence}: ${disciplines.map(({ label }) => label).join(', ')}` : `${sentence}.`
}
