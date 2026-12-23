import { describe, it, expect } from 'vitest'
import { loginPath, safeRedirectPath } from '~~/shared/utils/login-redirect'

describe('safeRedirectPath', () => {
  it.each([
    '/',
    '/events/vergangen',
    '/?untergrund=bahn&wrc=1&suche=stra%C3%9Fe+nord',
    '/abc123/kommentare?beitrag=4#k7',
  ])('keeps the path inside the app: %s', (path) => {
    expect(safeRedirectPath(path)).toBe(path)
  })

  it.each([
    ['a full address', 'https://evil.example/'],
    ['a protocol-relative address', '//evil.example'],
    ['a backslash, which browsers read as a slash', '/\\evil.example'],
    ['a tab, which browsers drop', '/\t/evil.example'],
    ['a line break, which browsers drop', '/\n/evil.example'],
    ['dots that resolve to a protocol-relative address', '/.//evil.example'],
    ['a script', 'javascript:alert(1)'],
    ['a path without a leading slash', 'evil.example'],
    ['an address that cannot be parsed', '//'],
  ])('refuses %s', (_, value) => {
    expect(safeRedirectPath(value)).toBeUndefined()
  })

  it.each([
    ['nothing', undefined],
    ['a parameter given twice', ['/', '/profil']],
  ])('refuses %s', (_, value) => {
    expect(safeRedirectPath(value)).toBeUndefined()
  })

  it.each(['/login', '/login?redirect=%2F', '/link-gesendet?claim=1'])('refuses %s, where a member has nothing to do', (path) => {
    expect(safeRedirectPath(path)).toBeUndefined()
  })
})

describe('loginPath', () => {
  it('leads back to the current page with its filters', () => {
    expect(loginPath({ path: '/events/vergangen', fullPath: '/events/vergangen?untergrund=bahn&suche=a%26b', query: { untergrund: 'bahn', suche: 'a&b' } }))
      .toBe('/login?redirect=%2Fevents%2Fvergangen%3Funtergrund%3Dbahn%26suche%3Da%2526b')
  })

  it('keeps the destination on the pages of the login itself', () => {
    expect(loginPath({ path: '/link-gesendet', fullPath: '/link-gesendet?redirect=/?wrc=1', query: { redirect: '/?wrc=1' } }))
      .toBe('/login?redirect=%2F%3Fwrc%3D1')
  })

  it('needs no destination on the login page without one', () => {
    expect(loginPath({ path: '/login', fullPath: '/login', query: {} })).toBe('/login')
  })
})
