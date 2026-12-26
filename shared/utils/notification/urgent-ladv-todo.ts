import type { LadvPerson } from '../ladv/ladv-todos'
import { emailGreeting } from './email-texts'

/** Was der Coach in LADV tun muss: nachmelden, die Meldung ändern oder abmelden. */
export const URGENT_LADV_ACTIONS = ['register', 'change', 'cancel'] as const
export type UrgentLadvAction = (typeof URGENT_LADV_ACTIONS)[number]

/** Inhalt des eiligen LADV-Todos, soweit die Texte davon abhängen. */
export interface UrgentLadvTodo {
  action: UrgentLadvAction
  person: LadvPerson
}

const HEADLINES: Record<UrgentLadvAction, (name: string) => string> = {
  register: name => `${name} in LADV nachmelden`,
  change: name => `LADV-Meldung von ${name} ändern`,
  cancel: name => `${name} in LADV abmelden`,
}

// Nennt den Stand, nicht was das Mitglied getan hat: Zum Nachmelden etwa führen Anmelden,
// Reaktivieren und andere Disziplinen.
const REASONS: Record<UrgentLadvAction, (name: string) => string> = {
  register: name => `${name} ist angemeldet, steht aber noch nicht in LADV.`,
  change: name => `die Anmeldung von ${name} passt nicht zur Meldung in LADV.`,
  cancel: name => `${name} hat sich abgemeldet, steht aber noch in LADV.`,
}

/** „Kim Beck in LADV nachmelden“, Überschrift der E-Mail, Titel des Pushs und Anfang des Betreffs. */
export function urgentLadvTodoHeadline({ action, person }: UrgentLadvTodo): string {
  return HEADLINES[action](person.name)
}

export function urgentLadvTodoIntro({ action, person }: UrgentLadvTodo, firstName: string | undefined): string {
  return `${emailGreeting(firstName)} ${REASONS[action](person.name)}`
}

/** „Sportfest, Meldeschluss 12. März. Anmelden: 100 m, Männer“ */
export function urgentLadvTodoPushBody({ person }: UrgentLadvTodo, event: { name: string, deadline: string }): string {
  return [`${event.name}, Meldeschluss ${event.deadline}`, ...person.lines].join('. ')
}
