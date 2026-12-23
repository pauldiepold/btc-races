import { describe, expect, it } from 'vitest'
import { isAnnouncementRoom, ROOMS } from '~~/shared/utils/rooms'

describe('isAnnouncementRoom', () => {
  it('recognises only the announcements room', () => {
    expect(ROOMS.filter(room => isAnnouncementRoom(room.slug)).map(room => room.title)).toEqual(['Ankündigungen'])
  })
})
