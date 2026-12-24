import { describe, it, expect } from 'vitest'
import { isLoginPage, loginPath, readRefusedLogin, refusedLoginPath, safeRedirectPath } from '~~/shared/utils/login-redirect'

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

  it.each(['/login', '/login?redirect=%2F', '/link-gesendet?claim=1', '/login/abgelaufen?redirect=%2F', '/login/abgelaufen/', '/Login?redirect=%2F'])('refuses %s, where a member has nothing to do', (path) => {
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

  it('keeps the destination after an expired link', () => {
    expect(loginPath({ path: '/login/abgelaufen', fullPath: '/login/abgelaufen?redirect=/abc123', query: { redirect: '/abc123' } }))
      .toBe('/login?redirect=%2Fabc123')
  })

  it('keeps the destination when the login page is spelled differently', () => {
    expect(loginPath({ path: '/Login/abgelaufen/', fullPath: '/Login/abgelaufen/?redirect=/abc123', query: { redirect: '/abc123' } }))
      .toBe('/login?redirect=%2Fabc123')
  })

  it('needs no destination on the login page without one', () => {
    expect(loginPath({ path: '/login', fullPath: '/login', query: {} })).toBe('/login')
  })
})

describe('isLoginPage', () => {
  it.each(['/login', '/link-gesendet', '/login/abgelaufen'])('knows %s', (path) => {
    expect(isLoginPage(path)).toBe(true)
  })

  it.each(['/login/', '/Login', '/link-gesendet/', '/login/abgelaufen/', '/LOGIN/Abgelaufen'])('knows %s, which the router opens as well', (path) => {
    expect(isLoginPage(path)).toBe(true)
  })

  it.each(['/', '/login/anderes', '/profil', '/abc123'])('does not claim %s', (path) => {
    expect(isLoginPage(path)).toBe(false)
  })
})

describe('refusedLoginPath and readRefusedLogin', () => {
  /** Wie der Router die Adresse liest. */
  function open(path: string) {
    const { pathname, searchParams } = new URL(path, 'https://app.example')
    return { pathname, ...readRefusedLogin(Object.fromEntries(searchParams)) }
  }

  it('leads to the expired page and remembers the destination', () => {
    expect(refusedLoginPath({ reason: 'expired', redirect: '/?suche=a&art=training' }))
      .toBe('/login/abgelaufen?redirect=%2F%3Fsuche%3Da%26art%3Dtraining')
    expect(refusedLoginPath({ reason: 'expired' })).toBe('/login/abgelaufen')
  })

  it.each([
    ['a foreign address', '//evil.example'],
    ['a login page', '/login/abgelaufen'],
  ])('drops %s as destination', (_, redirect) => {
    expect(refusedLoginPath({ reason: 'expired', redirect })).toBe('/login/abgelaufen')
  })

  it('knows why the login was refused and whether the link came from the app', () => {
    expect(open(refusedLoginPath({ reason: 'expired' }))).toEqual({ pathname: '/login/abgelaufen', reason: 'expired', fromApp: false })
    expect(open(refusedLoginPath({ reason: 'expired', fromApp: true }))).toMatchObject({ reason: 'expired', fromApp: true })
    expect(open(refusedLoginPath({ reason: 'inactive' }))).toMatchObject({ reason: 'inactive', fromApp: false })
  })

  it('treats unknown values like an expired link', () => {
    expect(readRefusedLogin({ grund: 'x', app: ['1', '1'] })).toEqual({ reason: 'expired', fromApp: false })
  })
})
