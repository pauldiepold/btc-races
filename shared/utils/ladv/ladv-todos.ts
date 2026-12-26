import type { LadvTodo } from '../../types/events'
import { deadlineCountdown, isDeadlineExpired } from '../event/deadlines'
import { ladvTodo, type LadvRegistration, type LadvRegistrationDiffEntry } from './ladv-diff'
import { ladvAgeClassLabel, ladvDisciplineLabel } from './ladv-labels'

type LadvTodoEvent = Pick<LadvTodo, 'eventId' | 'eventName' | 'eventDate' | 'registrationDeadline' | 'ladvId'>

export interface LadvTodoGroup {
  event: LadvTodoEvent
  todos: LadvTodo[]
}

/** Ein Abschnitt je Event, in der Reihenfolge der API: nächster Meldeschluss zuerst, ohne Meldeschluss zuletzt. */
export function groupLadvTodos(todos: readonly LadvTodo[]): LadvTodoGroup[] {
  const groups = new Map<string, LadvTodoGroup>()
  for (const todo of todos) {
    const group = groups.get(todo.eventId)
    if (group) group.todos.push(todo)
    else groups.set(todo.eventId, { event: todo, todos: [todo] })
  }
  return [...groups.values()]
}

export interface LadvTodoStep {
  type: LadvRegistrationDiffEntry['type']
  /** „Anmelden“ */
  action: string
  /** „10 km Straße, Frauen“, mehrere Disziplinen mit „·“ getrennt */
  text: string
}

const ACTIONS = [
  { type: 'remove', action: 'Abmelden' },
  { type: 'add', action: 'Anmelden' },
  { type: 'update', action: 'AK ändern' },
] as const

/** Was für eine Person in LADV zu tun ist, je Art eine Zeile. */
export function ladvTodoSteps(diff: readonly LadvRegistrationDiffEntry[]): LadvTodoStep[] {
  return ACTIONS
    .map(({ type, action }) => ({ type, action, text: diff.filter(entry => entry.type === type).map(entryLabel).join(' · ') }))
    .filter(step => step.text)
}

function entryLabel(entry: LadvRegistrationDiffEntry): string {
  const ageClass = ladvAgeClassLabel(entry.ageClass)
  const change = entry.type === 'update' ? `${ladvAgeClassLabel(entry.previousAgeClass)} → ${ageClass}` : ageClass
  return `${ladvDisciplineLabel(entry.discipline)}, ${change}`
}

export interface LadvPerson {
  name: string
  lines: string[]
}

/** Stand der Meldungen eines Events für die E-Mail an die Coaches, nach Namen sortiert. */
export function ladvReportingOverview(
  registrations: readonly (LadvRegistration & { name: string })[],
): { open: LadvPerson[], reported: LadvPerson[] } {
  const open: LadvPerson[] = []
  const reported: LadvPerson[] = []
  for (const registration of registrations.toSorted((a, b) => a.name.localeCompare(b.name, 'de'))) {
    const { name, status, ladvDisciplines } = registration
    const todo = ladvTodo(registration)
    if (todo) open.push({ name, lines: ladvTodoSteps(todo.diff).map(step => `${step.action}: ${step.text}`) })
    else if (status !== 'registered') continue
    else if (ladvDisciplines?.length) {
      reported.push({ name, lines: ladvDisciplines.map(d => `${ladvDisciplineLabel(d.discipline)}, ${ladvAgeClassLabel(d.ageClass)}`) })
    }
    else open.push({ name, lines: ['Keine Disziplin gewählt'] })
  }
  return { open, reported }
}

/**
 * Zeile im Profil: „9 offen, Meldeschluss morgen“. Überfälliges geht vor, solange es offen ist:
 * „9 offen, bei 2 Meldeschluss abgelaufen“, `overdue` ist dann wahr.
 */
export function ladvTodosSummary(todos: readonly LadvTodo[], now: Date = new Date()): { text: string, overdue: boolean } {
  if (!todos.length) return { text: 'Nichts offen', overdue: false }
  const open = `${todos.length} offen`
  const deadlines = todos.map(todo => todo.registrationDeadline).filter(deadline => deadline !== null).sort()
  const expired = deadlines.filter(deadline => isDeadlineExpired(deadline, now)).length
  if (expired) {
    const count = expired < todos.length ? `bei ${expired} ` : ''
    return { text: `${open}, ${count}Meldeschluss abgelaufen`, overdue: true }
  }
  const next = deadlines[0]
  return { text: next ? `${open}, Meldeschluss ${deadlineCountdown(next, now)}` : open, overdue: false }
}

/**
 * Wo es weitergeht, wenn das Todo `done` erledigt ist: das nächste noch offene, `null` am Ende der
 * Liste. Alle Angaben sind Nummern von Anmeldungen. `shown` ist die Reihenfolge, in der sie beim Antippen standen.
 */
export function nextLadvTodo(shown: readonly number[], done: number, open: readonly number[]): number | null {
  return shown.slice(shown.indexOf(done) + 1).find(id => open.includes(id)) ?? null
}
