import { describe, expect, it } from 'vitest'
import { canOpenPath } from '~~/shared/utils/admin-pages'

describe('canOpenPath', () => {
  it.each(['/admin/ladv-todos', '/admin/orte', '/admin/system'])('lets admins and superusers open %s, but no members or guests', (path) => {
    expect(canOpenPath(path, 'superuser')).toBe(true)
    expect(canOpenPath(path, 'admin')).toBe(true)
    expect(canOpenPath(path, 'member')).toBe(false)
    expect(canOpenPath(path, undefined)).toBe(false)
  })

  it.each(['/admin/mitglieder', '/admin/versand'])('lets only superusers open %s', (path) => {
    expect(canOpenPath(path, 'superuser')).toBe(true)
    expect(canOpenPath(path, 'admin')).toBe(false)
    expect(canOpenPath(path, 'member')).toBe(false)
    expect(canOpenPath(path, undefined)).toBe(false)
  })

  it.each([
    '/admin/mitglieder/',
    '/admin//mitglieder',
    '/Admin/Mitglieder',
    '/admin/mitglieder/7',
    '/admin/mitglieder?rolle=admin#liste',
  ])('cannot be bypassed with another spelling: %s', (path) => {
    expect(canOpenPath(path, 'admin')).toBe(false)
    expect(canOpenPath(path, 'superuser')).toBe(true)
  })

  it('keeps the rest of the area to admins', () => {
    for (const path of ['/admin', '/admin/unbekannt']) {
      expect(canOpenPath(path, 'admin')).toBe(true)
      expect(canOpenPath(path, 'member')).toBe(false)
    }
  })

  it.each(['/', '/profil', '/wrnk', '/administration'])('needs no role for %s', (path) => {
    expect(canOpenPath(path, 'member')).toBe(true)
    expect(canOpenPath(path, undefined)).toBe(true)
  })
})
