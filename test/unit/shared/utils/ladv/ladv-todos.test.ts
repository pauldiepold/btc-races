import { describe, expect, it } from 'vitest'
import type { LadvTodo } from '~~/shared/types/events'
import { groupLadvTodos, ladvReportingOverview, ladvTodosSummary, ladvTodoSteps, nextLadvTodo } from '~~/shared/utils/ladv/ladv-todos'

const todo = (registrationId: number, eventId: string, values: Partial<LadvTodo> = {}): LadvTodo => ({
  type: 'register',
  eventId,
  eventName: `Event ${eventId}`,
  eventDate: '2027-01-10',
  registrationDeadline: '2027-01-05',
  ladvId: 4711,
  registrationId,
  diff: [{ type: 'add', discipline: 'S10K', ageClass: 'W' }],
  wishDisciplines: [],
  userId: registrationId,
  firstName: 'Mara',
  lastName: 'Lindner',
  avatarUrl: null,
  ...values,
})

describe('groupLadvTodos', () => {
  it('puts all todos of an event into one section, in the order of the list', () => {
    // Gleiche Frist und gleicher Tag: Die API mischt dann An- und Abmeldungen beider Events.
    const groups = groupLadvTodos([todo(1, 'b'), todo(2, 'a'), todo(3, 'b', { type: 'cancel' }), todo(4, 'c')])

    expect(groups.map(({ event, todos }) => [event.eventId, todos.map(t => t.registrationId)])).toEqual([
      ['b', [1, 3]],
      ['a', [2]],
      ['c', [4]],
    ])
  })

  it('has no sections without todos', () => {
    expect(groupLadvTodos([])).toEqual([])
  })
})

describe('ladvTodoSteps', () => {
  it('names discipline and age class of what to report', () => {
    expect(ladvTodoSteps([{ type: 'add', discipline: 'S10K', ageClass: 'W' }])).toEqual([
      { type: 'add', action: 'Anmelden', text: '10 km Straße, Frauen' },
    ])
  })

  it('shows old and new age class of a change', () => {
    expect(ladvTodoSteps([{ type: 'update', discipline: 'S10K', ageClass: 'M', previousAgeClass: 'MJU20' }])).toEqual([
      { type: 'update', action: 'AK ändern', text: '10 km Straße, Männl. Jugend U20 → Männer' },
    ])
  })

  it('has one line per action, cancellations first', () => {
    expect(ladvTodoSteps([
      { type: 'update', discipline: 'L400', ageClass: 'M', previousAgeClass: 'M35' },
      { type: 'add', discipline: 'L800', ageClass: 'M' },
      { type: 'remove', discipline: 'L1K5', ageClass: 'M' },
      { type: 'add', discipline: 'L3K0', ageClass: 'M' },
    ])).toEqual([
      { type: 'remove', action: 'Abmelden', text: '1.500 m, Männer' },
      { type: 'add', action: 'Anmelden', text: '800 m, Männer · 3.000 m, Männer' },
      { type: 'update', action: 'AK ändern', text: '400 m, M35 → Männer' },
    ])
  })
})

describe('ladvTodosSummary', () => {
  // 10:00 Berlin
  const now = new Date('2027-01-04T09:00:00Z')
  const withDeadlines = (...deadlines: (string | null)[]) =>
    deadlines.map((registrationDeadline, i) => todo(i, `${i}`, { registrationDeadline }))

  it('names the number of todos and the next deadline', () => {
    expect(ladvTodosSummary(withDeadlines('2027-01-05', '2027-01-05', '2027-01-20', null), now))
      .toEqual({ text: '4 offen, Meldeschluss morgen', overdue: false })
  })

  it('puts expired deadlines before the next one and says how many todos they concern', () => {
    expect(ladvTodosSummary(withDeadlines('2026-12-20', '2027-01-03', '2027-01-05', null), now))
      .toEqual({ text: '4 offen, bei 2 Meldeschluss abgelaufen', overdue: true })
  })

  it('leaves out how many when every deadline has expired', () => {
    expect(ladvTodosSummary(withDeadlines('2026-12-20', '2027-01-03'), now))
      .toEqual({ text: '2 offen, Meldeschluss abgelaufen', overdue: true })
  })

  it('does not count a deadline of today as expired', () => {
    expect(ladvTodosSummary(withDeadlines('2027-01-04'), now)).toEqual({ text: '1 offen, Meldeschluss heute', overdue: false })
  })

  it('leaves out the deadline when no event has one', () => {
    expect(ladvTodosSummary(withDeadlines(null), now)).toEqual({ text: '1 offen', overdue: false })
  })

  it('says when nothing is open', () => {
    expect(ladvTodosSummary([], now)).toEqual({ text: 'Nichts offen', overdue: false })
  })
})

describe('nextLadvTodo', () => {
  const shown = [1, 2, 3, 4]

  it('is the todo that followed the saved one', () => {
    expect(nextLadvTodo(shown, 2, [1, 3, 4])).toBe(3)
  })

  it('skips todos that others have done in the meantime', () => {
    expect(nextLadvTodo(shown, 2, [1, 4])).toBe(4)
  })

  it('is missing after the last todo of the list', () => {
    expect(nextLadvTodo(shown, 4, [1, 2, 3])).toBeNull()
    expect(nextLadvTodo([1], 1, [])).toBeNull()
  })
})

describe('ladvReportingOverview', () => {
  const S10K = { discipline: 'S10K', ageClass: 'W' }
  const L800 = { discipline: 'L800', ageClass: 'W' }

  it('separates open from reported registrations and says what is to do', () => {
    expect(ladvReportingOverview([
      { name: 'Tom', status: 'canceled', wishDisciplines: [S10K], ladvDisciplines: [S10K] },
      { name: 'Aylin', status: 'registered', wishDisciplines: [S10K, L800], ladvDisciplines: null },
      { name: 'Mara', status: 'registered', wishDisciplines: [S10K], ladvDisciplines: [S10K] },
    ])).toEqual({
      open: [
        { name: 'Aylin', lines: ['Anmelden: 800 m, Frauen · 10 km Straße, Frauen'] },
        { name: 'Tom', lines: ['Abmelden: 10 km Straße, Frauen'] },
      ],
      reported: [{ name: 'Mara', lines: ['10 km Straße, Frauen'] }],
    })
  })

  it('never claims a registration without disciplines is reported', () => {
    expect(ladvReportingOverview([
      { name: 'Kim', status: 'registered', wishDisciplines: [], ladvDisciplines: null },
    ])).toEqual({ open: [{ name: 'Kim', lines: ['Keine Disziplin gewählt'] }], reported: [] })
  })

  it('leaves out cancellations that LADV does not know', () => {
    expect(ladvReportingOverview([
      { name: 'Finn', status: 'canceled', wishDisciplines: [S10K], ladvDisciplines: null },
    ])).toEqual({ open: [], reported: [] })
  })
})
