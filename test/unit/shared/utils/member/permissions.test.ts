import { describe, expect, it } from 'vitest'
import { can, roleLabel, type Access, type Permission } from '~~/shared/utils/member/permissions'

const member: Access = { roles: [], isSuperuser: false }
const coach: Access = { roles: ['coach'], isSuperuser: false }
const board: Access = { roles: ['board'], isSuperuser: false }
const both: Access = { roles: ['coach', 'board'], isSuperuser: false }
const superuser: Access = { roles: [], isSuperuser: true }

describe('can', () => {
  const allowed = (permission: Permission) =>
    Object.entries({ member, coach, board, both, superuser }).filter(([, user]) => can(user, permission)).map(([name]) => name)

  it.each<Permission>(['registrations.manage', 'events.set-priority'])('lets coaches use %s', (permission) => {
    expect(allowed(permission)).toEqual(['coach', 'both', 'superuser'])
  })

  it.each<Permission>(['announcements.write', 'threads.moderate', 'members.view'])('lets the board use %s', (permission) => {
    expect(allowed(permission)).toEqual(['board', 'both', 'superuser'])
  })

  it.each<Permission>(['events.edit-any', 'locations.manage', 'comments.pin', 'system.sync'])('lets coaches and the board use %s', (permission) => {
    expect(allowed(permission)).toEqual(['coach', 'board', 'both', 'superuser'])
  })

  it.each<Permission>([
    'members.assign-roles', 'members.override-emergency-brake', 'events.delete', 'events.edit-silently',
    'notifications.manage', 'system.maintain',
  ])('keeps %s to the superuser', (permission) => {
    expect(allowed(permission)).toEqual(['superuser'])
  })

  it('allows guests nothing', () => {
    expect(can(null, 'events.edit-any')).toBe(false)
    expect(can(undefined, 'events.edit-any')).toBe(false)
  })
})

describe('roleLabel', () => {
  it('names the roles, the board first', () => {
    expect(roleLabel(coach)).toBe('Coach')
    expect(roleLabel(board)).toBe('Vorstand')
    expect(roleLabel(both)).toBe('Vorstand · Coach')
  })

  it('calls the superuser Admin, whatever other roles they have', () => {
    expect(roleLabel(superuser)).toBe('Admin')
    expect(roleLabel({ roles: ['coach'], isSuperuser: true })).toBe('Admin')
  })

  it('is empty for members without a role', () => {
    expect(roleLabel(member)).toBeNull()
  })
})
