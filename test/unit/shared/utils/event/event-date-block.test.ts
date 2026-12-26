import { describe, expect, it } from 'vitest'
import { eventDateBlock } from '~~/shared/utils/event/event-date-block'

// 23. Dezember 2026, 12 Uhr in Berlin, ein Mittwoch
const now = new Date('2026-12-23T11:00:00Z')

type Event = Parameters<typeof eventDateBlock>[0]
const event = (extra: Partial<Event> = {}): Event =>
  ({ date: '2027-01-18', endDate: null, startTime: null, duration: null, cancelledAt: null, ...extra })
const cancelled = { cancelledAt: '2026-12-22T10:00:00Z' }
const camp = event({ date: '2026-12-22', endDate: '2026-12-26' })

describe('eventDateBlock', () => {
  describe('calendar sheet', () => {
    it('shows the short month and the day without a leading zero', () => {
      expect(eventDateBlock(event(), now)).toMatchObject({ month: 'Jan', day: '18' })
      expect(eventDateBlock(event({ date: '2027-04-09' }), now)).toMatchObject({ month: 'Apr', day: '9' })
    })

    it('always shows the first day of an event with several days', () => {
      expect(eventDateBlock(camp, now)).toMatchObject({ month: 'Dez', day: '22' })
    })

    it('has no month and day without a date', () => {
      expect(eventDateBlock(event({ date: null }), now)).toMatchObject({ month: null, day: null, tone: 'inactive' })
    })

    it.each([
      ['yesterday', event({ date: '2026-12-22' }), 'inactive'],
      ['today', event({ date: '2026-12-23' }), 'today'],
      ['tomorrow', event({ date: '2026-12-24' }), 'upcoming'],
      ['the second day of an event with several days', camp, 'today'],
      ['the last day of an event with several days', event({ date: '2026-12-20', endDate: '2026-12-23' }), 'today'],
      ['the day after an event with several days', event({ date: '2026-12-20', endDate: '2026-12-22' }), 'inactive'],
      ['a cancelled event today', event({ date: '2026-12-23', ...cancelled }), 'inactive'],
      ['a cancelled event to come', event(cancelled), 'inactive'],
    ])('tells %s apart', (_, given, tone) => {
      expect(eventDateBlock(given, now).tone).toBe(tone)
    })

    it('changes at midnight in Berlin', () => {
      const christmasEve = event({ date: '2026-12-24' })
      expect(eventDateBlock(christmasEve, new Date('2026-12-23T22:59:00Z')).tone).toBe('upcoming')
      expect(eventDateBlock(christmasEve, new Date('2026-12-23T23:01:00Z')).tone).toBe('today')
    })
  })

  describe('lines next to it', () => {
    const lines = (given: Event, at = now) => {
      const { title, subtitle } = eventDateBlock(given, at)
      return [title, subtitle]
    }

    it('puts the time first and the day below', () => {
      expect(lines(event({ startTime: '17:00' }))).toEqual(['17:00 Uhr', 'Montag, in 26 Tagen'])
      expect(lines(event({ date: '2026-12-23', startTime: '18:30', duration: 90 }))).toEqual(['18:30–20:00 Uhr', 'Heute'])
    })

    it('puts the day first without a start time, and the duration below if known', () => {
      expect(lines(event())).toEqual(['Montag, in 26 Tagen', null])
      expect(lines(event({ duration: 90 }))).toEqual(['Montag, in 26 Tagen', 'Dauer 1 Std. 30 Min.'])
    })

    it.each([
      ['today', '2026-12-23', 'Heute'],
      ['tomorrow', '2026-12-24', 'Morgen'],
      ['in two days', '2026-12-25', 'Freitag, in 2 Tagen'],
      ['in 60 days', '2027-02-21', 'Sonntag, in 60 Tagen'],
      ['in 61 days', '2027-02-22', 'Mo, 22. Feb. 2027'],
      ['in the past', '2026-12-16', 'Mi, 16. Dez. 2026'],
    ])('names the day %s', (_, date, expected) => {
      expect(lines(event({ date }))[0]).toBe(expected)
    })

    it('names the full date of a cancelled event, even today', () => {
      expect(lines(event({ startTime: '17:00', ...cancelled }))).toEqual(['17:00 Uhr', 'Mo, 18. Jan. 2027'])
      expect(lines(event({ date: '2026-12-23', ...cancelled }))[0]).toBe('Mi, 23. Dez. 2026')
    })

    it.each([
      ['tomorrow', '2026-12-24', '2026-12-27', '24.–27. Dez. 2026', 'Ab morgen'],
      ['within 60 days', '2027-01-08', '2027-01-10', '8.–10. Jan. 2027', 'Ab Freitag, in 16 Tagen'],
      ['further away', '2027-04-09', '2027-04-16', '9.–16. Apr. 2027', null],
      ['on the first day', '2026-12-23', '2026-12-26', '23.–26. Dez. 2026', 'Läuft gerade'],
      ['on the last day', '2026-12-20', '2026-12-23', '20.–23. Dez. 2026', 'Läuft gerade'],
      ['when it is over', '2026-12-18', '2026-12-20', '18.–20. Dez. 2026', null],
    ])('shows the period of an event with several days %s', (_, date, endDate, title, subtitle) => {
      expect(lines(event({ date, endDate }))).toEqual([title, subtitle])
    })

    it('shows only the period if an event with several days is cancelled', () => {
      expect(lines({ ...camp, ...cancelled })).toEqual(['22.–26. Dez. 2026', null])
    })

    it('says so when there is no date yet', () => {
      expect(lines(event({ date: null, startTime: '17:00', duration: 60 }))).toEqual(['Termin offen', null])
    })
  })
})
