import { describe, expect, it } from 'vitest'
import { earliestLastDay, moveFirstDay } from '~~/shared/utils/event/event-days'

describe('moveFirstDay', () => {
  const move = (date: string, endDate: string, to: string) => moveFirstDay({ date, endDate }, to).endDate

  it('moves the last day by as many days', () => {
    expect(moveFirstDay({ date: '2026-05-01', endDate: '2026-05-05' }, '2026-05-08')).toEqual({ date: '2026-05-08', endDate: '2026-05-12' })
    expect(move('2026-05-01', '2026-05-05', '2026-04-28')).toBe('2026-05-02')
  })

  it.each([
    ['into the next month', '2026-05-01', '2026-05-05', '2026-05-29', '2026-06-02'],
    ['across the turn of the year', '2026-12-20', '2026-12-23', '2026-12-30', '2027-01-02'],
    ['across the change to summer time', '2026-03-20', '2026-03-22', '2026-03-28', '2026-03-30'],
    ['across a leap day', '2028-02-20', '2028-02-22', '2028-02-28', '2028-03-01'],
  ])('counts calendar days %s', (_, date, endDate, to, expected) => {
    expect(move(date, endDate, to)).toBe(expected)
  })

  it('leaves the last day alone while there is no distance to keep', () => {
    expect(move('', '2026-05-05', '2026-05-01')).toBe('2026-05-05')
    expect(move('2026-05-01', '', '2026-05-08')).toBe('')
    expect(move('2026-05-01', '2026-05-05', '')).toBe('2026-05-05')
    // Hier wird wohl gerade der erste Tag berichtigt.
    expect(move('2026-05-09', '2026-05-05', '2026-05-01')).toBe('2026-05-05')
  })
})

describe('earliestLastDay', () => {
  // In Berlin ist schon der 11. Mai.
  const now = new Date('2026-05-10T22:30:00Z')

  it.each([
    ['the day after a first day to come', '2026-05-20', null, '2026-05-21'],
    ['tomorrow when it starts today', '2026-05-11', null, '2026-05-12'],
    ['today while the event is running', '2026-05-09', null, '2026-05-11'],
    ['today without a first day', '', null, '2026-05-11'],
    ['the saved last day of a past event', '2026-05-01', '2026-05-05', '2026-05-05'],
    ['not a saved last day that is later', '2026-05-20', '2026-05-24', '2026-05-21'],
  ])('is %s', (_, date, saved, expected) => {
    expect(earliestLastDay(date, saved, now)).toBe(expected)
  })
})
