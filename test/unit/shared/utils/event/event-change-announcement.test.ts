import { describe, it, expect } from 'vitest'
import { isEventChangeAnnounced } from '~~/shared/utils/event/event-change-announcement'

const NOW = new Date('2026-05-10T10:00:00Z')
const saved = { date: '2026-05-14', endDate: null, startTime: '09:00', location: 'Volkspark', cancelledAt: null }

const announced = (changes: object, before: object = {}) =>
  isEventChangeAnnounced({ ...saved, ...before }, { ...saved, ...before, ...changes }, NOW)

describe('isEventChangeAnnounced', () => {
  it.each([
    ['date', { date: '2026-05-15' }],
    ['last day', { endDate: '2026-05-16' }],
    ['start', { startTime: '10:00' }],
    ['location', { location: 'Potsdam' }],
  ])('announces a new %s', (_, changes) => {
    expect(announced(changes)).toBe(true)
  })

  it('stays quiet when nothing members plan with has changed', () => {
    expect(announced({})).toBe(false)
    expect(announced({ location: 'Volkspark ' })).toBe(false)
    // Alte Einträge tragen eine Uhrzeit am Datum, gemeint ist der Tag.
    expect(announced({ date: '2026-05-14' }, { date: '2026-05-14T00:00:00' })).toBe(false)
  })

  it('stays quiet for a cancelled event', () => {
    expect(announced({ location: 'Potsdam' }, { cancelledAt: NOW })).toBe(false)
    expect(announced({ location: 'Potsdam', cancelledAt: NOW })).toBe(false)
  })

  it('goes by the new days when the event is past', () => {
    expect(announced({ location: 'Potsdam' }, { date: '2026-05-09' })).toBe(false)
    expect(announced({ date: '2026-05-09' })).toBe(false)
    expect(announced({ date: '2026-05-20' }, { date: '2026-05-09' })).toBe(true)
    expect(announced({ location: 'Potsdam' }, { date: '2026-05-08', endDate: '2026-05-10' })).toBe(true)
  })
})
