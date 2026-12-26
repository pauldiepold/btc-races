import { describe, expect, it } from 'vitest'
import { eventDayColumn, eventDeadlineNotice, eventRowDetails, eventRowWhen, groupEventsByMonth, shortEventLocation } from '~~/shared/utils/event/event-list'
import type { EventType, RegistrationStatus } from '~~/shared/utils/registration/registration'

describe('shortEventLocation', () => {
  it.each([
    ['Berlin · Stadion Lichterfelde', 'Stadion Lichterfelde'],
    ['Berlin·Stadion Lichterfelde', 'Stadion Lichterfelde'],
    ['Tempelhofer Feld', 'Tempelhofer Feld'],
    ['Berlin, Teststadion', 'Berlin, Teststadion'],
  ])('shortens “%s” to the venue', (location, short) => {
    expect(shortEventLocation(location)).toBe(short)
  })

  it('falls back to the city without a venue', () => {
    expect(shortEventLocation('Berlin · ')).toBe('Berlin')
  })

  it.each([null, '', ' · '])('is null when there is no location (%j)', (location) => {
    expect(shortEventLocation(location)).toBeNull()
  })
})

describe('groupEventsByMonth', () => {
  const on = (...dates: (string | null)[]) => dates.map((date, id) => ({ id, date }))
  const summary = (events: { id: number, date: string | null }[]) =>
    groupEventsByMonth(events, event => event.date).map(group => [group.label, group.entries.map(e => e.id)])

  it('puts events of the same month into one section, in the given order', () => {
    expect(summary(on('2026-05-05', '2026-05-05', '2026-05-31', '2026-06-01'))).toEqual([
      ['Mai 2026', [0, 1, 2]],
      ['Juni 2026', [3]],
    ])
  })

  it('separates the same month of different years', () => {
    expect(summary(on('2026-12-31', '2027-01-01', '2027-12-24'))).toEqual([
      ['Dezember 2026', [0]],
      ['Januar 2027', [1]],
      ['Dezember 2027', [2]],
    ])
  })

  it('keeps a descending order for past events', () => {
    expect(summary(on('2026-01-02', '2025-12-30', '2025-12-01'))).toEqual([
      ['Januar 2026', [0]],
      ['Dezember 2025', [1, 2]],
    ])
  })

  it('collects events without a date in the last section, wherever they appear', () => {
    expect(summary(on(null, '2026-05-05', null))).toEqual([
      ['Mai 2026', [1]],
      ['Termin offen', [0, 2]],
    ])
  })

  it('has no sections without events', () => {
    expect(summary([])).toEqual([])
  })

  it('groups entries that carry their event inside', () => {
    const registrations = [
      { id: 7, event: { date: '2026-05-05' } },
      { id: 8, event: { date: null } },
      { id: 9, event: { date: '2026-05-31' } },
    ]
    const sections = groupEventsByMonth(registrations, registration => registration.event.date)
    expect(sections.map(({ label, entries }) => [label, entries.map(({ id }) => id)])).toEqual([
      ['Mai 2026', [7, 9]],
      ['Termin offen', [8]],
    ])
  })
})

describe('eventDayColumn', () => {
  // 10:00 Berlin (CEST), ein Dienstag
  const now = new Date('2026-05-05T08:00:00Z')

  it('shows weekday and day without a leading zero', () => {
    expect(eventDayColumn('2026-05-07', now)).toEqual({ weekday: 'Do', day: '7', isToday: false })
    expect(eventDayColumn('2026-05-16', now)).toEqual({ weekday: 'Sa', day: '16', isToday: false })
  })

  it('says „Heute“ instead of the weekday today', () => {
    expect(eventDayColumn('2026-05-05', now)).toEqual({ weekday: 'Heute', day: '5', isToday: true })
  })

  it('switches to the next day at midnight Berlin time', () => {
    // 23:30 und 00:30 Berlin, in UTC beide am 5. Mai
    expect(eventDayColumn('2026-05-05', new Date('2026-05-05T21:30:00Z')).weekday).toBe('Heute')
    expect(eventDayColumn('2026-05-05', new Date('2026-05-05T22:30:00Z')).weekday).toBe('Di')
    expect(eventDayColumn('2026-05-06', new Date('2026-05-05T22:30:00Z')).weekday).toBe('Heute')
  })

  it('shows a dash without a date', () => {
    expect(eventDayColumn(null, now)).toEqual({ weekday: null, day: '–', isToday: false })
  })
})

describe('eventRowWhen', () => {
  it('is the start time, for several days the period', () => {
    expect(eventRowWhen({ date: '2026-05-01', endDate: null, startTime: '18:30' })).toBe('18:30')
    expect(eventRowWhen({ date: '2026-05-01', endDate: '2026-05-05', startTime: null })).toBe('1.–5. Mai')
    expect(eventRowWhen({ date: '2026-05-01', endDate: null, startTime: null })).toBeNull()
  })
})

describe('eventDeadlineNotice', () => {
  // 10:00 Berlin (CEST)
  const now = new Date('2026-05-05T08:00:00Z')
  const competition = {
    type: 'competition' as const,
    date: '2026-06-20' as string | null,
    endDate: null,
    cancelledAt: null,
    registrationDeadline: '2026-05-28' as string | null,
  }
  const notice = (event: Partial<Omit<typeof competition, 'type' | 'cancelledAt'>> & { type?: EventType, cancelledAt?: Date }, status: RegistrationStatus | null = null) =>
    eventDeadlineNotice({ ...competition, ...event }, status, now)

  it('names the day while the deadline is more than 3 days away', () => {
    expect(notice({})).toEqual({ text: 'Meldeschluss 28. Mai', urgency: 'normal' })
    expect(notice({ registrationDeadline: '2026-05-09' })).toEqual({ text: 'Meldeschluss 9. Mai', urgency: 'normal' })
  })

  it.each([
    ['2026-05-08', 'Meldeschluss in 3 Tagen'],
    ['2026-05-07', 'Meldeschluss in 2 Tagen'],
    ['2026-05-06', 'Meldeschluss morgen'],
    ['2026-05-05', 'Meldeschluss heute'],
  ])('counts down and warns in the last 3 days (%s)', (registrationDeadline, text) => {
    expect(notice({ registrationDeadline })).toEqual({ text, urgency: 'soon' })
  })

  it('says that the deadline has passed from the following day', () => {
    expect(notice({ registrationDeadline: '2026-05-04' })).toEqual({ text: 'Meldefrist abgelaufen', urgency: 'expired' })
  })

  it('follows the Berlin day, not the UTC day', () => {
    // 00:30 Berlin am 6. Mai
    expect(eventDeadlineNotice({ ...competition, registrationDeadline: '2026-05-05' }, null, new Date('2026-05-05T22:30:00Z')))
      .toEqual({ text: 'Meldefrist abgelaufen', urgency: 'expired' })
  })

  it('treats „Vielleicht“ like no answer', () => {
    expect(notice({}, 'maybe')?.text).toBe('Meldeschluss 28. Mai')
    expect(notice({ registrationDeadline: '2026-05-06' }, 'maybe')?.urgency).toBe('soon')
    expect(notice({ registrationDeadline: '2026-05-04' }, 'maybe')?.text).toBe('Meldefrist abgelaufen')
  })

  it.each(['registered', 'yes', 'canceled', 'no'] as const)('is silent once answered with %s', (status) => {
    expect(notice({ registrationDeadline: '2026-05-06' }, status)).toBeNull()
  })

  it('is silent for cancelled events', () => {
    expect(notice({ cancelledAt: new Date('2026-05-01T10:00:00Z') })).toBeNull()
    expect(notice({ cancelledAt: new Date('2026-05-01T10:00:00Z') }, 'maybe')).toBeNull()
  })

  it('is silent for past events, but not on the event day', () => {
    expect(notice({ date: '2026-05-04', registrationDeadline: '2026-05-01' })).toBeNull()
    expect(notice({ date: '2026-05-05', registrationDeadline: '2026-05-01' })?.text).toBe('Meldefrist abgelaufen')
  })

  it('is shown for events without a date', () => {
    expect(notice({ date: null })?.text).toBe('Meldeschluss 28. Mai')
  })

  it('is silent without a deadline and for types that show none', () => {
    expect(notice({ registrationDeadline: null })).toBeNull()
    expect(notice({ type: 'training' })).toBeNull()
    expect(notice({ type: 'social' })).toBeNull()
  })
})

describe('eventRowDetails', () => {
  // 10:00 Berlin (CEST)
  const now = new Date('2026-05-05T08:00:00Z')
  const event = {
    type: 'competition' as EventType,
    date: '2026-06-20',
    endDate: null,
    cancelledAt: null as Date | null,
    registrationDeadline: null as string | null,
    adminTodoCount: undefined as number | undefined,
  }
  const cancelledAt = new Date('2026-05-01T10:00:00Z')
  const details = (overrides: Partial<typeof event>, classification: string[] = [], status: RegistrationStatus | null = null) =>
    eventRowDetails({ ...event, ...overrides }, classification, status, now)
  const texts = (...args: Parameters<typeof details>) => details(...args).map(detail => detail.text)

  it.each(['training', 'social'] as const)('has nothing to add for a plain %s, even when answered', (type) => {
    expect(details({ type }, [], 'yes')).toEqual([])
  })

  it.each(['competition', 'ladv', 'ladv_external'] as const)('names the category of a %s without classification', (type) => {
    expect(texts({ type })).toEqual(['Wettkampf'])
    expect(texts({ type }, ['Bahn', 'NDM', 'WRC'])).toEqual(['Bahn', 'NDM', 'WRC'])
  })

  it('lists classification, deadline and LADV todos in this order', () => {
    expect(details({ registrationDeadline: '2026-05-07', adminTodoCount: 2 }, ['Bahn'])).toEqual([
      { text: 'Bahn', tone: 'muted' },
      { text: 'Meldeschluss in 2 Tagen', tone: 'warning' },
      { text: '2 LADV-Todos', tone: 'strong' },
    ])
  })

  it.each(['2026-05-28', '2026-05-04'])('warns only about a close deadline, not about %s', (registrationDeadline) => {
    expect(details({ registrationDeadline }, ['Bahn'])[1]?.tone).toBe('muted')
  })

  it('starts with the cancellation and drops the deadline', () => {
    expect(details({ cancelledAt, registrationDeadline: '2026-05-07', adminTodoCount: 1 })).toEqual([
      { text: 'Abgesagt', tone: 'negative' },
      { text: 'Wettkampf', tone: 'muted' },
      { text: '1 LADV-Todo', tone: 'strong' },
    ])
    expect(texts({ type: 'training', cancelledAt })).toEqual(['Abgesagt'])
  })

  it('is silent without open LADV todos', () => {
    expect(texts({ adminTodoCount: 0 }, ['Bahn'])).toEqual(['Bahn'])
  })
})
