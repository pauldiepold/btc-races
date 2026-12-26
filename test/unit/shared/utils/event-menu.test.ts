import { describe, expect, it } from 'vitest'
import { eventMenuItems } from '~~/shared/utils/event-menu'

const member = { id: 1, role: 'member' } as const
const admin = { id: 2, role: 'admin' } as const
const superuser = { id: 3, role: 'superuser' } as const

const training = { type: 'training', ladvId: null, cancelledAt: null, createdBy: 99 } as const
const ladvEvent = { type: 'ladv', ladvId: 4711, cancelledAt: null, createdBy: 99 } as const

describe('eventMenuItems', () => {
  it('offers nothing to guests and to members without ownership', () => {
    expect(eventMenuItems(ladvEvent, null)).toEqual([])
    expect(eventMenuItems(ladvEvent, member)).toEqual([])
    expect(eventMenuItems({ ...ladvEvent, cancelledAt: new Date() }, member)).toEqual([])
  })

  it('lets the creator edit and cancel, but nothing reserved for admins', () => {
    expect(eventMenuItems({ ...ladvEvent, createdBy: member.id }, member)).toEqual(['edit', 'cancel'])
  })

  it('offers admins every entry of an open LADV event except deleting it', () => {
    expect(eventMenuItems(ladvEvent, admin)).toEqual(
      ['register-member', 'edit', 'ladv-entry', 'ladv-meldeliste', 'ladv-sync', 'cancel'],
    )
  })

  it('counts superusers as admins and lets only them delete', () => {
    expect(eventMenuItems(ladvEvent, superuser)).toEqual(
      ['register-member', 'edit', 'ladv-entry', 'ladv-meldeliste', 'ladv-sync', 'cancel', 'delete'],
    )
  })

  it('has no LADV entries for types without LADV stand, even with a LADV id', () => {
    expect(eventMenuItems(training, admin)).toEqual(['register-member', 'edit', 'cancel'])
    expect(eventMenuItems({ ...ladvEvent, type: 'ladv_external' }, admin)).toEqual(['register-member', 'edit', 'cancel'])
  })

  it('keeps the sync but drops the LADV links when the LADV id is missing', () => {
    expect(eventMenuItems({ ...ladvEvent, ladvId: null }, admin)).toEqual(
      ['register-member', 'edit', 'ladv-sync', 'cancel'],
    )
  })

  it('replaces cancelling with reactivating and registering nobody on a cancelled event', () => {
    const cancelled = { ...training, cancelledAt: new Date(), createdBy: member.id }
    expect(eventMenuItems(cancelled, member)).toEqual(['edit', 'cancel-reason', 'uncancel'])
    expect(eventMenuItems(cancelled, superuser)).toEqual(['edit', 'cancel-reason', 'uncancel', 'delete'])
  })

  it('does not treat an event without creator as owned', () => {
    expect(eventMenuItems({ ...training, createdBy: null }, member)).toEqual([])
  })
})
