import { describe, expect, it } from 'vitest'
import { threadDeleteWarning, threadMenuItems } from '~~/shared/utils/thread-menu'

const author = { id: 1, role: 'member' } as const
const member = { id: 2, role: 'member' } as const
const admin = { id: 3, role: 'admin' } as const
const superuser = { id: 4, role: 'superuser' } as const

const post = { roomSlug: 'training', createdBy: author.id, eventId: null, deletedAt: null } as const

describe('threadMenuItems', () => {
  it('lets the author edit and delete their own Beitrag', () => {
    expect(threadMenuItems(post, author)).toEqual(['edit', 'delete'])
  })

  it('lets admins and superusers only delete a foreign Beitrag', () => {
    expect(threadMenuItems(post, admin)).toEqual(['delete'])
    expect(threadMenuItems(post, superuser)).toEqual(['delete'])
  })

  it('lets admins and superusers also edit a foreign Ankündigung', () => {
    const announcement = { ...post, roomSlug: 'announcements' } as const
    expect(threadMenuItems(announcement, admin)).toEqual(['edit', 'delete'])
    expect(threadMenuItems(announcement, superuser)).toEqual(['edit', 'delete'])
    expect(threadMenuItems(announcement, member)).toEqual([])
  })

  it('offers nothing to other members and without a session', () => {
    expect(threadMenuItems(post, member)).toEqual([])
    expect(threadMenuItems({ ...post, createdBy: null }, member)).toEqual([])
    expect(threadMenuItems(post, null)).toEqual([])
  })

  it('offers nothing for a deleted Beitrag or an Event-Thread', () => {
    expect(threadMenuItems({ ...post, deletedAt: new Date() }, admin)).toEqual([])
    expect(threadMenuItems({ ...post, eventId: 42 }, admin)).toEqual([])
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
