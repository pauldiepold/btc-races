import { describe, it, expect } from 'vitest'
import { berlinDay, deadlineCountdown, isDeadlineExpired, isEventPast } from '../../../../../shared/utils/event/deadlines'

describe('berlinDay', () => {
  it.each([
    ['summer time', '2026-06-09T21:59:59Z', '2026-06-09', '2026-06-09T22:00:00Z', '2026-06-10'],
    ['winter time', '2026-12-31T22:59:59Z', '2026-12-31', '2026-12-31T23:00:00Z', '2027-01-01'],
    // Umstellung am 29.3. um 2 Uhr und am 25.10. um 3 Uhr: Der Tag hat 23 bzw. 25 Stunden.
    ['start of the day the clocks go forward', '2026-03-28T22:59:59Z', '2026-03-28', '2026-03-28T23:00:00Z', '2026-03-29'],
    ['end of the day the clocks go forward', '2026-03-29T21:59:59Z', '2026-03-29', '2026-03-29T22:00:00Z', '2026-03-30'],
    ['start of the day the clocks go back', '2026-10-24T21:59:59Z', '2026-10-24', '2026-10-24T22:00:00Z', '2026-10-25'],
    ['end of the day the clocks go back', '2026-10-25T22:59:59Z', '2026-10-25', '2026-10-25T23:00:00Z', '2026-10-26'],
  ])('changes at midnight in Berlin: %s', (_, before, dayBefore, after, dayAfter) => {
    expect(berlinDay(new Date(before))).toBe(dayBefore)
    expect(berlinDay(new Date(after))).toBe(dayAfter)
  })
})

describe('isDeadlineExpired', () => {
  it('returns false when deadline is null', () => {
    expect(isDeadlineExpired(null)).toBe(false)
    expect(isDeadlineExpired(null, new Date())).toBe(false)
  })

  it('returns false on the deadline day (Berlin time, early morning)', () => {
    // Stichtag = 8.5.2026, jetzt = 03:00 Berlin am gleichen Tag (= 01:00 UTC bei CEST)
    const now = new Date('2026-05-08T01:00:00Z')
    expect(isDeadlineExpired('2026-05-08', now)).toBe(false)
  })

  it('returns false on the deadline day (Berlin time, late evening)', () => {
    // 23:30 Berlin am Stichtag (= 21:30 UTC bei CEST)
    const now = new Date('2026-05-08T21:30:00Z')
    expect(isDeadlineExpired('2026-05-08', now)).toBe(false)
  })

  it('returns true the day after the deadline (Berlin time)', () => {
    // 00:30 Berlin am Folgetag (= 22:30 UTC am Vortag bei CEST)
    const now = new Date('2026-05-08T22:30:00Z')
    expect(isDeadlineExpired('2026-05-08', now)).toBe(true)
  })

  it('returns false the day before the deadline', () => {
    const now = new Date('2026-05-07T15:00:00Z')
    expect(isDeadlineExpired('2026-05-08', now)).toBe(false)
  })

  it('handles Date input identically to string input', () => {
    const now = new Date('2026-05-08T12:00:00Z')
    const deadlineDate = new Date('2026-05-08T00:00:00Z')
    expect(isDeadlineExpired(deadlineDate, now)).toBe(false)
    expect(isDeadlineExpired('2026-05-08', now)).toBe(false)
  })

  it('handles ISO date-time strings (uses date portion only)', () => {
    const now = new Date('2026-05-08T12:00:00Z')
    expect(isDeadlineExpired('2026-05-08T23:59:59Z', now)).toBe(false)
    expect(isDeadlineExpired('2026-05-07T23:59:59Z', now)).toBe(true)
  })

  it('handles winter time (CET, UTC+1) correctly at day boundary', () => {
    // Deadline 8.1.2026, 23:30 Berlin (= 22:30 UTC bei CET)
    const beforeMidnight = new Date('2026-01-08T22:30:00Z')
    expect(isDeadlineExpired('2026-01-08', beforeMidnight)).toBe(false)

    // 00:30 Berlin am 9.1.2026 (= 23:30 UTC am 8.1. bei CET)
    const afterMidnight = new Date('2026-01-08T23:30:00Z')
    expect(isDeadlineExpired('2026-01-08', afterMidnight)).toBe(true)
  })
})

describe('isEventPast', () => {
  const on = (date: string | null, endDate: string | null = null) => ({ date, endDate })

  it('is false without a date', () => {
    expect(isEventPast(on(null))).toBe(false)
  })

  it('is false on the event day until midnight Berlin time', () => {
    // 23:30 Berlin am Event-Tag (CEST)
    expect(isEventPast(on('2026-05-08'), new Date('2026-05-08T21:30:00Z'))).toBe(false)
  })

  it('is true from the following day in Berlin time, even if it is still the event day in UTC', () => {
    // 00:30 Berlin am Folgetag
    expect(isEventPast(on('2026-05-08'), new Date('2026-05-08T22:30:00Z'))).toBe(true)
  })

  it('is false before the event day', () => {
    expect(isEventPast(on('2026-05-08'), new Date('2026-05-07T12:00:00Z'))).toBe(false)
  })

  it('counts the last day of a multi-day event', () => {
    const camp = on('2026-05-01', '2026-05-05')
    expect(isEventPast(camp, new Date('2026-05-03T12:00:00Z'))).toBe(false)
    // 23:30 und 00:30 Berlin
    expect(isEventPast(camp, new Date('2026-05-05T21:30:00Z'))).toBe(false)
    expect(isEventPast(camp, new Date('2026-05-05T22:30:00Z'))).toBe(true)
  })
})

describe('deadlineCountdown', () => {
  // 10:00 Berlin (CEST)
  const now = new Date('2026-05-05T08:00:00Z')

  it('counts the remaining calendar days', () => {
    expect(deadlineCountdown('2026-05-10', now)).toBe('in 5 Tagen')
    expect(deadlineCountdown('2026-05-07', now)).toBe('in 2 Tagen')
  })

  it('names tomorrow and today', () => {
    expect(deadlineCountdown('2026-05-06', now)).toBe('morgen')
    expect(deadlineCountdown('2026-05-05', now)).toBe('heute')
  })

  it('says when the deadline has passed', () => {
    expect(deadlineCountdown('2026-05-04', now)).toBe('abgelaufen')
    expect(deadlineCountdown('2025-05-05', now)).toBe('abgelaufen')
  })

  it('is empty without a deadline', () => {
    expect(deadlineCountdown(null, now)).toBeNull()
  })
})
