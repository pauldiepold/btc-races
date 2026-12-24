import { describe, expect, it } from 'vitest'
import { atNoon, dayMonthLabel, dayRangeLabel, daysSince, shortDateLabel, shortMonthLabel, weekdayLabel } from '~~/shared/utils/calendar-day'

describe('atNoon', () => {
  it.each(['2026-01-01', '2026-03-29', '2026-10-25', '2026-12-31'])('keeps the calendar day in Berlin: %s', (day) => {
    expect(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(atNoon(day))).toBe(day)
  })

  it('ignores a time after the date', () => {
    expect(atNoon('2026-05-16T23:59:00Z')).toEqual(atNoon('2026-05-16'))
  })
})

describe('labels in Berlin time', () => {
  // Samstag, 16. Mai 2026, 00:30 in Berlin, in UTC noch Freitag
  const afterMidnight = new Date('2026-05-15T22:30:00Z')

  it('shortens the weekday without a dot', () => {
    expect(weekdayLabel(afterMidnight)).toBe('Sa')
  })

  it('writes out the month', () => {
    expect(dayMonthLabel(afterMidnight)).toBe('16. Mai')
    expect(dayMonthLabel(atNoon('2026-09-03'))).toBe('3. September')
  })

  it('shortens the month alone without a dot', () => {
    expect(shortMonthLabel(afterMidnight)).toBe('Mai')
    expect(shortMonthLabel(atNoon('2026-12-03'))).toBe('Dez')
  })

  it('shortens the month and adds the year', () => {
    expect(shortDateLabel(afterMidnight)).toBe('16. Mai 2026')
    expect(shortDateLabel(atNoon('2026-04-14'))).toBe('14. Apr. 2026')
  })
})

describe('dayRangeLabel', () => {
  it.each([
    ['within a month', '2026-05-01', '2026-05-05', '1.–5. Mai', '1.–5. Mai 2026'],
    ['within a month with a short name', '2026-12-14', '2026-12-18', '14.–18. Dez.', '14.–18. Dez. 2026'],
    ['across months', '2026-04-30', '2026-05-03', '30. Apr. – 3. Mai', '30. Apr. – 3. Mai 2026'],
    ['across the turn of the year', '2026-12-30', '2027-01-02', '30. Dez. – 2. Jan.', '30. Dez. 2026 – 2. Jan. 2027'],
    ['in the same month of different years', '2026-05-30', '2027-05-02', '30. Mai – 2. Mai', '30. Mai 2026 – 2. Mai 2027'],
  ])('names both days %s', (_, first, last, short, withYear) => {
    expect(dayRangeLabel(first, last)).toBe(short)
    expect(dayRangeLabel(first, last, { year: true })).toBe(withYear)
  })
})

describe('daysSince', () => {
  // 00:30 am 26. Oktober in Berlin, am Tag nach der Zeitumstellung
  const now = new Date('2026-10-25T23:30:00Z')

  it.each([
    ['the same day', '2026-10-25T23:10:00Z', 0],
    ['minutes before midnight', '2026-10-25T22:50:00Z', 1],
    ['before the clocks changed', '2026-10-24T12:00:00Z', 2],
    ['the year before', '2025-10-26T12:00:00Z', 365],
    ['a later day', '2026-10-27T12:00:00Z', -1],
  ])('counts calendar days in Berlin: %s', (_, at, expected) => {
    expect(daysSince(new Date(at), now)).toBe(expected)
  })
})
