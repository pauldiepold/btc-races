import { describe, expect, it } from 'vitest'
import { durationBetween, endFromDuration, isSameDaySchedule, moveStart } from '~~/shared/utils/event/event-times'

describe('endFromDuration', () => {
  it('adds the duration to the start', () => {
    expect(endFromDuration('18:30', 90)).toBe('20:00')
    expect(endFromDuration('09:05', 5)).toBe('09:10')
    expect(endFromDuration('22:00', 119)).toBe('23:59')
  })

  it.each([
    ['without a start', null, 90],
    ['without a duration', '18:30', null],
    ['at midnight', '22:00', 120],
    ['on the next day', '22:00', 150],
    ['for several days', '18:00', 48 * 60],
  ])('has no end %s', (_, start, duration) => {
    expect(endFromDuration(start, duration)).toBeNull()
  })
})

describe('durationBetween', () => {
  it('counts the minutes from start to end', () => {
    expect(durationBetween('18:30', '20:00')).toBe(90)
    expect(durationBetween('00:00', '23:59')).toBe(1439)
  })

  it.each([
    ['the end equals the start', '18:30', '18:30'],
    ['the end is before the start', '18:30', '17:00'],
    ['there is no end', '18:30', ''],
    ['there is no start', '', '18:30'],
  ])('is null when %s', (_, start, end) => {
    expect(durationBetween(start, end)).toBeNull()
  })
})

describe('moveStart', () => {
  const times = { startTime: '18:30', endTime: '20:00' }

  it('moves the end along with the start', () => {
    expect(moveStart(times, '17:00')).toEqual({ startTime: '17:00', endTime: '18:30' })
    expect(moveStart(times, '22:29')).toEqual({ startTime: '22:29', endTime: '23:59' })
  })

  it('clears an end that would fall on the next day', () => {
    expect(moveStart(times, '22:30')).toEqual({ startTime: '22:30', endTime: '' })
    expect(moveStart(times, '23:00')).toEqual({ startTime: '23:00', endTime: '' })
  })

  it('clears the end together with the start', () => {
    expect(moveStart(times, '')).toEqual({ startTime: '', endTime: '' })
  })

  it('leaves a missing end empty', () => {
    expect(moveStart({ startTime: '18:30', endTime: '' }, '19:00')).toEqual({ startTime: '19:00', endTime: '' })
  })

  it('keeps an end that was not after the old start, so correcting the start is enough', () => {
    expect(moveStart({ startTime: '18:30', endTime: '17:00' }, '16:00')).toEqual({ startTime: '16:00', endTime: '17:00' })
  })
})

describe('isSameDaySchedule', () => {
  it.each([
    [null, null],
    ['18:30', null],
    ['22:00', 119],
  ])('accepts %s with a duration of %s', (start, duration) => {
    expect(isSameDaySchedule(start, duration)).toBe(true)
  })

  it.each([
    ['22:00', 120],
    [null, 90],
    ['24:00', null],
    ['12:60', null],
    ['12:00', 0],
    ['12:00', -10],
  ])('rejects %s with a duration of %s', (start, duration) => {
    expect(isSameDaySchedule(start, duration)).toBe(false)
  })
})
