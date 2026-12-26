import { counted } from '../counted'
import type { LadvPerson } from '../ladv/ladv-todos'
import { emailGreeting } from './email-texts'

/** Inhalt der täglichen LADV-Todos, soweit die Texte davon abhängen. */
export interface DailyLadvTodos {
  /** „12. März“ */
  nextDeadline: string
  /** Events mit naher Frist, die nächste zuerst, mindestens eines */
  near: { eventName: string, people: LadvPerson[] }[]
}

/** Ein Todo je Person und Event. */
export function countLadvTodos(events: readonly { people: readonly LadvPerson[] }[]): number {
  return events.reduce((count, { people }) => count + people.length, 0)
}

const countedTodos = ({ near }: DailyLadvTodos) => counted(countLadvTodos(near), 'LADV-Todo', 'LADV-Todos')

/** „3 LADV-Todos, nächster Meldeschluss 12. März“. Mit Datum statt „heute“: Der Versand lässt sich später erneut senden. */
export function dailyLadvTodosSubject(todos: DailyLadvTodos): string {
  return `${countedTodos(todos)}, nächster Meldeschluss ${todos.nextDeadline}`
}

/** Überschrift und Einleitung der E-Mail. */
export function dailyLadvTodosTexts(todos: DailyLadvTodos, firstName: string | undefined): { title: string, intro: string } {
  return {
    title: `${countedTodos(todos)} ${countLadvTodos(todos.near) === 1 ? 'steht' : 'stehen'} an`,
    intro: `${emailGreeting(firstName)} in LADV ist noch etwas zu tun. Der nächste Meldeschluss ist am ${todos.nextDeadline}.`,
  }
}

/** „Nächster Meldeschluss 12. März: Sportfest. Dazu 2 weitere Wettkämpfe.“ */
export function dailyLadvTodosPush(todos: DailyLadvTodos): { title: string, body: string } {
  const [first, ...others] = todos.near
  const next = `Nächster Meldeschluss ${todos.nextDeadline}: ${first!.eventName}`
  return {
    title: dailyLadvTodosTexts(todos, undefined).title,
    body: others.length ? `${next}. Dazu ${counted(others.length, 'weiterer Wettkampf', 'weitere Wettkämpfe')}.` : next,
  }
}

/** Was nicht in der E-Mail steht: Todos mit späterer oder ohne Frist. `null`, wenn es keine gibt. */
export function laterLadvTodosText(count: number): string | null {
  if (count === 0) return null
  return `Dazu ${count === 1 ? 'kommt 1 weiteres Todo' : `kommen ${count} weitere Todos`} mit späterem oder ohne Meldeschluss.`
}
