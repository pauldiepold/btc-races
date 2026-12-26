import { describe, expect, it } from 'vitest'
import type { Access } from '~~/shared/utils/member/permissions'
import { eventMenuItems } from '~~/shared/utils/event/event-menu'

const member = { id: 1, roles: [], isSuperuser: false } satisfies { id: number } & Access
const admin = { id: 2, roles: ['coach', 'board'], isSuperuser: false } satisfies { id: number } & Access
const coach = { id: 4, roles: ['coach'], isSuperuser: false } satisfies { id: number } & Access
const board = { id: 5, roles: ['board'], isSuperuser: false } satisfies { id: number } & Access
const superuser = { id: 3, roles: [], isSuperuser: true } satisfies { id: number } & Access

const training = { type: 'training', ladvId: null, cancelledAt: null, createdBy: 99 } as const
const ladvEvent = { type: 'ladv', ladvId: 4711, cancelledAt: null, createdBy: 99 } as const

describe('eventMenuItems', () => {
  it('offers nothing to guests and to members without ownership', () => {
    expect(eventMenuItems(ladvEvent, null)).toEqual([])
    expect(eventMenuItems(ladvEvent, member)).toEqual([])
    expect(eventMenuItems({ ...ladvEvent, cancelledAt: new Date() }, member)).toEqual([])
  })

  it('lets the creator edit and cancel, but nothing that needs a role', () => {
    expect(eventMenuItems({ ...ladvEvent, createdBy: member.id }, member)).toEqual(['edit', 'cancel'])
  })

  it('offers coaches on the board every entry of an open LADV event except deleting it', () => {
    expect(eventMenuItems(ladvEvent, admin)).toEqual(
      ['register-member', 'edit', 'ladv-entry', 'ladv-meldeliste', 'ladv-sync', 'cancel'],
    )
  })

  it('leaves registrations and their LADV links to coaches', () => {
    expect(eventMenuItems(ladvEvent, coach)).toEqual(eventMenuItems(ladvEvent, admin))
    expect(eventMenuItems(ladvEvent, board)).toEqual(['edit', 'ladv-sync', 'cancel'])
  })

  it('offers superusers everything and lets only them delete', () => {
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
