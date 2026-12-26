import { describe, expect, it } from 'vitest'
import { adminPagesFor, canOpenPath } from '~~/shared/utils/admin/admin-pages'
import type { Access } from '~~/shared/utils/member/permissions'

const member: Access = { roles: [], isSuperuser: false }
const coach: Access = { roles: ['coach'], isSuperuser: false }
const board: Access = { roles: ['board'], isSuperuser: false }
const superuser: Access = { roles: [], isSuperuser: true }

describe('adminPagesFor', () => {
  it('lists the pages of each role in order', () => {
    const labels = (user: Access | undefined) => adminPagesFor(user).map(page => page.label)
    expect(labels(coach)).toEqual(['LADV-Todos', 'Orte', 'System'])
    expect(labels(board)).toEqual(['Orte', 'Mitglieder', 'System'])
    expect(labels(superuser)).toEqual(['LADV-Todos', 'Orte', 'Mitglieder', 'Versand', 'System'])
    expect(labels(member)).toEqual([])
    expect(labels(undefined)).toEqual([])
  })
})

describe('canOpenPath', () => {
  it.each<[string, Access[]]>([
    ['/admin/ladv-todos', [coach, superuser]],
    ['/admin/orte', [coach, board, superuser]],
    ['/admin/mitglieder', [board, superuser]],
    ['/admin/versand', [superuser]],
    ['/admin/system', [coach, board, superuser]],
  ])('lets only those with the permission open %s', (path, allowed) => {
    expect([member, coach, board, superuser].filter(user => canOpenPath(path, user))).toEqual(allowed)
    expect(canOpenPath(path, undefined)).toBe(false)
  })

  it.each([
    '/admin/mitglieder/',
    '/admin//mitglieder',
    '/Admin/Mitglieder',
    '/admin/mitglieder/7',
    '/admin/mitglieder?rolle=coach#liste',
  ])('cannot be bypassed with another spelling: %s', (path) => {
    expect(canOpenPath(path, coach)).toBe(false)
    expect(canOpenPath(path, board)).toBe(true)
  })

  it('keeps the rest of the area to those who may open one of its pages', () => {
    for (const path of ['/admin', '/admin/unbekannt']) {
      expect([member, coach, board, superuser].filter(user => canOpenPath(path, user))).toEqual([coach, board, superuser])
    }
  })

  it.each(['/', '/profil', '/wrnk', '/administration'])('needs no role for %s', (path) => {
    expect(canOpenPath(path, member)).toBe(true)
    expect(canOpenPath(path, undefined)).toBe(true)
  })
})
