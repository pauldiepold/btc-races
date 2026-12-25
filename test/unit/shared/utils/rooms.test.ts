import { describe, expect, it } from 'vitest'
import { eventCategoryLabels } from '~~/app/utils/event'
import { EVENT_CATEGORIES } from '~~/shared/utils/registration'
import { isAnnouncementRoom, ROOMS } from '~~/shared/utils/rooms'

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
