import { describe, expect, it } from 'vitest'
import { overviewEventsFor, weeklyOverviewSubject, weeklyOverviewTexts } from '~~/shared/utils/notification/weekly-overview'

describe('overviewEventsFor', () => {
  const events = [
    { eventType: 'ladv', createdBy: 1 },
    { eventType: 'competition', createdBy: 2 },
    { eventType: 'training', createdBy: null },
    { eventType: 'social', createdBy: 2 },
  ] as const

  it('keeps the chosen categories and leaves out own events', () => {
    expect(overviewEventsFor(events, { userId: 1, eventCategories: ['competition', 'training'] })).toEqual([events[1], events[2]])
    expect(overviewEventsFor(events, { userId: 2, eventCategories: ['social'] })).toEqual([])
    expect(overviewEventsFor(events, { userId: 3 })).toEqual([])
  })
})

describe('weeklyOverviewSubject', () => {
  it.each([
    [['A'], 'Neues Event: A'],
    [['A', 'B'], 'Neue Events: A und B'],
    [['A', 'B', 'C'], 'Neue Events: A, B und 1 weiteres'],
    [['A', 'B', 'C', 'D'], 'Neue Events: A, B und 2 weitere'],
  ])('%o: %s', (names, subject) => {
    expect(weeklyOverviewSubject(names)).toBe(subject)
  })
})

describe('weeklyOverviewTexts', () => {
  it.each([
    [1, 'Neues Event', 'Hallo Kim, dieses Event ist neu dabei.'],
    [2, 'Neue Events', 'Hallo Kim, diese Events sind neu dabei.'],
  ])('%i: %s', (eventCount, title, intro) => {
    expect(weeklyOverviewTexts(eventCount, 'Kim')).toEqual({ title, intro })
  })
})
