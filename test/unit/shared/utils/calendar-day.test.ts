import { describe, expect, it } from 'vitest'
import { atNoon, dayMonthLabel, shortDateLabel, shortMonthLabel, weekdayLabel } from '~~/shared/utils/calendar-day'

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
