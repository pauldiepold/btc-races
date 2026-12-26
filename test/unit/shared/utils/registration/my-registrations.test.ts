import { describe, expect, it } from 'vitest'
import {
  filterMyRegistrations,
  ladvReportStatus,
  myRegistrationDetails,
  selectMyRegistrations,
  showsCategoryFilter,
  splitNextRegistration,
} from '~~/shared/utils/registration/my-registrations'
import type { EventCategory, EventType, RegistrationStatus } from '~~/shared/utils/registration/registration'

// 10:00 Berlin (CEST), ein Dienstag
const now = new Date('2026-05-05T08:00:00Z')
const cancelledAt = new Date('2026-05-01T10:00:00Z')
const L800 = { discipline: 'L800', ageClass: 'M' }

interface Options {
  type?: EventType
  status?: RegistrationStatus
  date?: string | null
  endDate?: string | null
  startTime?: string | null
  cancelledAt?: Date | null
  registrationDeadline?: string | null
  wish?: { discipline: string, ageClass: string }[]
  ladv?: { discipline: string, ageClass: string }[] | null
}

const registration = ({ type = 'training', status = 'yes', wish = [], ladv = null, ...event }: Options = {}) => ({
  status,
  wishDisciplines: wish,
  ladvDisciplines: ladv,
  event: { type, date: '2026-05-16', endDate: null, startTime: null, cancelledAt: null, registrationDeadline: null, ...event },
})

describe('selectMyRegistrations', () => {
  const isListed = (timeRange: 'upcoming' | 'past', options: Options) =>
    selectMyRegistrations([registration(options)], timeRange, now).length === 1

  const past = '2026-05-04'

  it.each<[string, Options, { upcoming: boolean, past: boolean }]>([
    ['registered', { type: 'competition', status: 'registered' }, { upcoming: true, past: true }],
    ['yes', { status: 'yes' }, { upcoming: true, past: true }],
    ['maybe', { status: 'maybe' }, { upcoming: true, past: false }],
    ['no', { status: 'no' }, { upcoming: false, past: false }],
    ['canceled, never reported to LADV', { type: 'ladv', status: 'canceled', wish: [L800] }, { upcoming: false, past: false }],
    ['canceled, removed from LADV', { type: 'ladv', status: 'canceled', wish: [L800], ladv: [] }, { upcoming: false, past: false }],
    ['canceled, still reported to LADV', { type: 'ladv', status: 'canceled', wish: [L800], ladv: [L800] }, { upcoming: true, past: false }],
  ])('lists %s', (_, options, expected) => {
    expect({
      upcoming: isListed('upcoming', options),
      past: isListed('past', { ...options, date: past }),
    }).toEqual(expected)
  })

  it.each<[string, Options, boolean]>([
    ['registered', { type: 'competition', status: 'registered' }, true],
    ['yes', { status: 'yes' }, true],
    ['maybe', { status: 'maybe' }, true],
    ['no', { status: 'no' }, false],
    ['canceled, still reported to LADV', { type: 'ladv', status: 'canceled', ladv: [L800] }, false],
  ])('lists a cancelled event only while it is upcoming, depending on the answer (%s)', (_, options, upcoming) => {
    expect(isListed('upcoming', { ...options, cancelledAt })).toBe(upcoming)
    expect(isListed('past', { ...options, cancelledAt, date: past })).toBe(false)
  })

  it('counts an event as upcoming until its day is over in Berlin', () => {
    const today = [registration({ date: '2026-05-05' })]
    // 23:30 und 00:30 Berlin, in UTC beide am 5. Mai
    const evening = new Date('2026-05-05T21:30:00Z')
    const afterMidnight = new Date('2026-05-05T22:30:00Z')
    expect(selectMyRegistrations(today, 'upcoming', evening)).toHaveLength(1)
    expect(selectMyRegistrations(today, 'past', evening)).toHaveLength(0)
    expect(selectMyRegistrations(today, 'upcoming', afterMidnight)).toHaveLength(0)
    expect(selectMyRegistrations(today, 'past', afterMidnight)).toHaveLength(1)
  })

  it('counts a multi-day event as upcoming until its last day is over', () => {
    expect(isListed('upcoming', { date: '2026-05-01', endDate: '2026-05-05' })).toBe(true)
    expect(isListed('past', { date: '2026-05-01', endDate: '2026-05-05' })).toBe(false)
    expect(isListed('upcoming', { date: '2026-05-01', endDate: past })).toBe(false)
    expect(isListed('past', { date: '2026-05-01', endDate: past })).toBe(true)
  })

  it('counts events without a date as upcoming', () => {
    expect(isListed('upcoming', { date: null })).toBe(true)
    expect(isListed('past', { date: null })).toBe(false)
  })

  const order = (timeRange: 'upcoming' | 'past', ...events: [date: string | null, startTime: string | null][]) =>
    selectMyRegistrations(events.map(([date, startTime]) => registration({ date, startTime })), timeRange, now)
      .map(({ event }) => [event.date, event.startTime])

  it('starts with the next event, by start time within a day, without a date last', () => {
    expect(order(
      'upcoming',
      [null, null],
      ['2026-06-06', '11:00'],
      ['2026-05-16', null],
      ['2026-05-16', '17:30'],
      ['2026-05-05', '18:30'],
      ['2026-05-16', '09:00'],
    )).toEqual([
      ['2026-05-05', '18:30'],
      ['2026-05-16', '09:00'],
      ['2026-05-16', '17:30'],
      ['2026-05-16', null],
      ['2026-06-06', '11:00'],
      [null, null],
    ])
  })

  it('starts with the latest past event, still by start time within a day', () => {
    expect(order(
      'past',
      ['2025-12-30', '10:00'],
      ['2026-05-02', null],
      ['2026-05-02', '17:30'],
      ['2026-05-04', '18:30'],
      ['2026-05-02', '09:00'],
    )).toEqual([
      ['2026-05-04', '18:30'],
      ['2026-05-02', '09:00'],
      ['2026-05-02', '17:30'],
      ['2026-05-02', null],
      ['2025-12-30', '10:00'],
    ])
  })

  it('leaves the given list untouched', () => {
    const given = [registration({ date: '2026-06-06' }), registration({ date: '2026-05-16' })]
    selectMyRegistrations(given, 'upcoming', now)
    expect(given.map(({ event }) => event.date)).toEqual(['2026-06-06', '2026-05-16'])
  })
})

describe('ladvReportStatus', () => {
  const L1500 = { discipline: 'L1K5', ageClass: 'M' }
  const reportStatus = (options: Options) =>
    ladvReportStatus(registration({ type: 'ladv', status: 'registered', ...options }), now)

  it.each<[string, Options, ReturnType<typeof ladvReportStatus>]>([
    ['nothing is reported yet', { wish: [L800], ladv: null }, 'not-reported'],
    ['the report was withdrawn', { wish: [L800], ladv: [] }, 'not-reported'],
    ['nothing is reported and no discipline is chosen', { wish: [], ladv: null }, 'not-reported'],
    ['the report matches the wish', { wish: [L800, L1500], ladv: [L1500, L800] }, 'reported'],
    ['a discipline was added', { wish: [L800, L1500], ladv: [L800] }, 'change-pending'],
    ['a discipline was swapped', { wish: [L1500], ladv: [L800] }, 'change-pending'],
    ['only the age class differs', { wish: [{ ...L800, ageClass: 'M35' }], ladv: [L800] }, 'change-pending'],
    ['every discipline was dropped', { wish: [], ladv: [L800] }, 'change-pending'],
    ['canceled but still reported', { status: 'canceled', wish: [L800], ladv: [L800] }, 'cancel-pending'],
    ['canceled and no longer reported', { status: 'canceled', wish: [L800], ladv: null }, null],
  ])('knows when %s', (_, options, expected) => {
    expect(reportStatus(options)).toBe(expected)
  })

  it('has nothing to say about cancelled and past events', () => {
    expect(reportStatus({ wish: [L800], ladv: [L800], cancelledAt })).toBeNull()
    expect(reportStatus({ wish: [L800], ladv: [L800], date: '2026-05-04' })).toBeNull()
    expect(reportStatus({ wish: [L800], ladv: [L800], date: '2026-05-05' })).toBe('reported')
  })

  it.each(['ladv_external', 'competition', 'training', 'social'] as const)('does not apply to %s', (type) => {
    expect(reportStatus({ type })).toBeNull()
  })
})

describe('myRegistrationDetails', () => {
  const L100 = { discipline: 'L100', ageClass: 'M' }
  /** Texte mit normalen Leerzeichen; geschützt sind sie nur für den Umbruch. */
  const texts = (options: Options) =>
    myRegistrationDetails(registration(options), now).map(({ text }) => text.replaceAll('\u00A0', ' '))

  const ladv = { type: 'ladv', status: 'registered' } as const
  const competition = { type: 'competition', status: 'registered' } as const

  it('names the wished disciplines in their usual order, without age classes, then the LADV report', () => {
    expect(texts({ ...ladv, wish: [L800, L100], ladv: [L800, L100] })).toEqual(['100 m, 800 m', 'In LADV gemeldet'])
    expect(texts({ ...ladv, wish: [L800], ladv: null })).toEqual(['800 m', 'Noch nicht in LADV gemeldet'])
    expect(texts({ ...ladv, wish: [L800], ladv: [L100] })).toEqual(['800 m', 'Änderung noch nicht in LADV'])
  })

  it('names a discipline once, even with two age classes', () => {
    expect(texts({ ...ladv, wish: [L800, { ...L800, ageClass: 'M35' }] })[0]).toBe('800 m')
  })

  it('may only break between disciplines, not within one', () => {
    const [disciplines] = myRegistrationDetails(registration({ ...ladv, wish: [L100, L800] }), now)
    expect(disciplines).toMatchObject({ text: '100\u00A0m, 800\u00A0m', breakable: true })
  })

  it('marks only the finished report with a check', () => {
    const checks = (options: Options) => myRegistrationDetails(registration({ ...ladv, ...options }), now).map(({ check }) => !!check)
    expect(checks({ wish: [L800], ladv: [L800] })).toEqual([false, true])
    expect(checks({ wish: [L800], ladv: null })).toEqual([false, false])
  })

  it('says „Wettkampf“ without disciplines', () => {
    expect(texts(competition)).toEqual(['Wettkampf'])
    expect(texts({ ...ladv, wish: [], ladv: null })).toEqual(['Wettkampf', 'Noch nicht in LADV gemeldet'])
  })

  it('only mentions the open report after canceling', () => {
    expect(texts({ ...ladv, status: 'canceled', wish: [L800], ladv: [L800] })).toEqual(['Abmeldung noch nicht in LADV'])
  })

  it('starts with „Abgesagt“ and drops the LADV report, but keeps the disciplines', () => {
    expect(texts({ ...ladv, wish: [L800], ladv: [L800], cancelledAt })).toEqual(['Abgesagt', '800 m'])
    expect(texts({ type: 'training', cancelledAt })).toEqual(['Abgesagt'])
  })

  it('keeps the disciplines of past events without the LADV report', () => {
    expect(texts({ ...ladv, wish: [L800], ladv: [L800], date: '2026-05-04' })).toEqual(['800 m'])
  })

  it('names the deadline only while undecided', () => {
    const registrationDeadline = '2026-05-07'
    expect(myRegistrationDetails(registration({ ...competition, status: 'maybe', registrationDeadline }), now)).toMatchObject([
      { text: 'Wettkampf', tone: 'muted' },
      { text: 'Meldeschluss in 2 Tagen', tone: 'warning' },
    ])
    expect(texts({ ...competition, registrationDeadline })).toEqual(['Wettkampf'])
  })

  it('has nothing to add for trainings and socials', () => {
    expect(texts({ type: 'training' })).toEqual([])
    expect(texts({ type: 'social', status: 'maybe' })).toEqual([])
  })
})

describe('category filter of my registrations', () => {
  const ofTypes = (...types: EventType[]) => types.map(type => ({ event: { type } }))
  const types = (category: EventCategory | null) =>
    filterMyRegistrations(ofTypes('ladv', 'training', 'social', 'competition', 'ladv_external'), { category })
      .map(({ event }) => event.type)

  it('shows everything without a category', () => {
    expect(types(null)).toEqual(['ladv', 'training', 'social', 'competition', 'ladv_external'])
  })

  it('shows only the chosen category, in the given order', () => {
    expect(types('competition')).toEqual(['ladv', 'competition', 'ladv_external'])
    expect(types('training')).toEqual(['training'])
    expect(types('social')).toEqual(['social'])
  })

  it('appears from two categories on', () => {
    expect(showsCategoryFilter(ofTypes('training', 'social'), { category: null })).toBe(true)
    expect(showsCategoryFilter(ofTypes('training', 'training'), { category: null })).toBe(false)
    expect(showsCategoryFilter([], { category: null })).toBe(false)
  })

  it('counts all kinds of competitions as one category', () => {
    expect(showsCategoryFilter(ofTypes('ladv', 'competition', 'ladv_external'), { category: null })).toBe(false)
  })

  it('stays while a category is chosen, even if there is nothing to choose from', () => {
    expect(showsCategoryFilter(ofTypes('training'), { category: 'social' })).toBe(true)
    expect(showsCategoryFilter([], { category: 'competition' })).toBe(true)
  })

  it('waits for the data, even with a category in the address', () => {
    expect(showsCategoryFilter(null, { category: null })).toBe(false)
    expect(showsCategoryFilter(null, { category: 'training' })).toBe(false)
  })
})

describe('splitNextRegistration', () => {
  const split = (...given: Options[]) => {
    const registrations = given.map(registration)
    const { next, rest } = splitNextRegistration(registrations)
    return { next: next && registrations.indexOf(next), rest: rest.map(entry => registrations.indexOf(entry)) }
  }

  it('takes the first registration out of the list and keeps the order of the others', () => {
    expect(split({}, {}, {})).toEqual({ next: 0, rest: [1, 2] })
  })

  it('counts „Vielleicht“ like a firm answer', () => {
    expect(split({ status: 'maybe' }, {})).toEqual({ next: 0, rest: [1] })
  })

  it.each([
    ['a cancelled event', { cancelledAt }],
    ['a withdrawn registration still open at LADV', { type: 'ladv', status: 'canceled', wish: [L800], ladv: [L800] }],
  ] satisfies [string, Options][])('leaves %s in the list and takes the one after it', (_, skipped) => {
    expect(split(skipped, {}, {})).toEqual({ next: 1, rest: [0, 2] })
  })

  it('has no next registration without a date', () => {
    expect(split({ date: null })).toEqual({ next: null, rest: [0] })
  })

  it('has no next registration in an empty list', () => {
    expect(split()).toEqual({ next: null, rest: [] })
  })
})
