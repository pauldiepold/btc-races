import { describe, expect, it } from 'vitest'
import { EVENT_CATEGORIES, eventCategoryLabels } from '~~/shared/utils/registration/registration'
import { getRoom, isAnnouncementRoom, ROOMS } from '~~/shared/utils/threads/rooms'

describe('ROOMS', () => {
  it('names and orders the rooms like the event filter, between announcements and the rest', () => {
    expect(ROOMS.map(room => room.title)).toEqual([
      'Ankündigungen',
      ...EVENT_CATEGORIES.map(category => eventCategoryLabels[category]),
      'Sonstiges',
    ])
  })
})

describe('isAnnouncementRoom', () => {
  it('recognises only the announcements room', () => {
    expect(ROOMS.filter(room => isAnnouncementRoom(room.slug)).map(room => room.title)).toEqual(['Ankündigungen'])
  })
})

describe('mandatory rooms', () => {
  it('marks the Ankündigungen room mandatory', () => {
    const room = getRoom('announcements')!
    expect(room.mandatory).toBe(true)
  })

  it('has no other mandatory room', () => {
    for (const slug of ['training', 'team', 'races', 'social'] as const) {
      const room = getRoom(slug)!
      expect(room.mandatory).toBe(false)
    }
  })
})

describe('getRoom', () => {
  it('returns the room config for a known slug', () => {
    expect(getRoom('training')?.slug).toBe('training')
  })

  it('returns undefined for an unknown slug', () => {
    expect(getRoom('nonsense')).toBeUndefined()
  })
})
