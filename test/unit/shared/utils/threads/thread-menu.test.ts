import { describe, expect, it } from 'vitest'
import type { Access } from '~~/shared/utils/member/permissions'
import { threadDeleteWarning, threadMenuItems } from '~~/shared/utils/threads/thread-menu'

const author = { id: 1, roles: [], isSuperuser: false } satisfies { id: number } & Access
const member = { id: 2, roles: [], isSuperuser: false } satisfies { id: number } & Access
const board = { id: 3, roles: ['board'], isSuperuser: false } satisfies { id: number } & Access
const coach = { id: 5, roles: ['coach'], isSuperuser: false } satisfies { id: number } & Access
const superuser = { id: 4, roles: [], isSuperuser: true } satisfies { id: number } & Access

const post = { roomSlug: 'training', createdBy: author.id, eventId: null, deletedAt: null } as const

describe('threadMenuItems', () => {
  it('lets the author edit and delete their own Beitrag', () => {
    expect(threadMenuItems(post, author)).toEqual(['edit', 'delete'])
  })

  it('lets the board and superusers only delete a foreign Beitrag', () => {
    expect(threadMenuItems(post, board)).toEqual(['delete'])
    expect(threadMenuItems(post, superuser)).toEqual(['delete'])
  })

  it('lets the board and superusers also edit a foreign Ankündigung', () => {
    const announcement = { ...post, roomSlug: 'announcements' } as const
    expect(threadMenuItems(announcement, board)).toEqual(['edit', 'delete'])
    expect(threadMenuItems(announcement, superuser)).toEqual(['edit', 'delete'])
    expect(threadMenuItems(announcement, member)).toEqual([])
  })

  it('offers coaches nothing on foreign posts, but keeps their own Ankündigung theirs', () => {
    const announcement = { ...post, roomSlug: 'announcements' } as const
    expect(threadMenuItems(post, coach)).toEqual([])
    expect(threadMenuItems(announcement, coach)).toEqual([])
    expect(threadMenuItems({ ...announcement, createdBy: coach.id }, coach)).toEqual(['edit', 'delete'])
  })

  it('offers nothing to other members and without a session', () => {
    expect(threadMenuItems(post, member)).toEqual([])
    expect(threadMenuItems({ ...post, createdBy: null }, member)).toEqual([])
    expect(threadMenuItems(post, null)).toEqual([])
  })

  it('offers nothing for a deleted Beitrag or an Event-Thread', () => {
    expect(threadMenuItems({ ...post, deletedAt: new Date() }, board)).toEqual([])
    expect(threadMenuItems({ ...post, eventId: 42 }, board)).toEqual([])
  })
})

describe('threadDeleteWarning', () => {
  it.each([
    [0, 'Der Beitrag ist danach für niemanden mehr sichtbar. Das lässt sich nicht zurücknehmen.'],
    [1, 'Der Beitrag und sein Kommentar sind danach für niemanden mehr sichtbar. Das lässt sich nicht zurücknehmen.'],
    [11, 'Der Beitrag und seine 11 Kommentare sind danach für niemanden mehr sichtbar. Das lässt sich nicht zurücknehmen.'],
  ])('names what disappears with %i comments', (count, warning) => {
    expect(threadDeleteWarning(count)).toBe(warning)
  })
})
