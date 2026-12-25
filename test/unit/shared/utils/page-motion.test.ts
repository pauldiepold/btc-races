import { describe, expect, it } from 'vitest'
import { pageMotion } from '~~/shared/utils/page-motion'

describe('pageMotion', () => {
  it.each([
    ['/', '/wrnk'],
    ['/wrnk', '/wrnk/kommentare'],
    ['/beitraege', '/beitraege/7'],
    ['/profil', '/admin/ladv-todos'],
    ['/admin/ladv-todos', '/wrnk'],
    ['/wrnk', '/events/wrnk/bearbeiten'],
    ['/events/neu', '/wrnk'],
    ['/?wrc=1', '/wrnk'],
  ])('slides a subpage in: %s → %s', (from, to) => {
    expect(pageMotion({ from, to })).toBe('in')
  })

  it.each([
    ['/wrnk', '/'],
    ['/wrnk/kommentare', '/wrnk'],
    ['/wrnk', '/admin/ladv-todos'],
    ['/admin/ladv-todos', '/profil'],
    ['/anmeldungen/vergangen', '/anmeldungen'],
  ])('slides a subpage out when going back: %s → %s', (from, to) => {
    expect(pageMotion({ from, to, history: 'back' })).toBe('out')
  })

  it('slides out when the back button leads up without a previous page', () => {
    expect(pageMotion({ from: '/wrnk', to: '/', leaving: true })).toBe('out')
    expect(pageMotion({ from: '/events/wrnk/bearbeiten', to: '/wrnk', leaving: true })).toBe('out')
  })

  it('slides in again when going forward in the history', () => {
    expect(pageMotion({ from: '/', to: '/wrnk', history: 'forward' })).toBe('in')
  })

  it.each([undefined, 'back', 'forward'] as const)('switches between main pages without motion (history: %s)', (history) => {
    expect(pageMotion({ from: '/', to: '/beitraege', history })).toBeNull()
    expect(pageMotion({ from: '/profil/', to: '/', history })).toBeNull()
  })

  it('has no motion when a tab is tapped on a subpage, nor when going back from there', () => {
    expect(pageMotion({ from: '/wrnk', to: '/beitraege' })).toBeNull()
    expect(pageMotion({ from: '/beitraege', to: '/wrnk', history: 'back' })).toBeNull()
    expect(pageMotion({ from: '/wrnk', to: '/beitraege', history: 'forward' })).toBeNull()
  })

  it.each([
    ['/wrnk', '/?redirect=%2Fwrnk'],
    ['/?redirect=%2Fwrnk', '/wrnk'],
    ['/?redirect=%2Fwrnk', '/link-gesendet'],
    ['/link-gesendet', '/wrnk'],
    ['/anmeldung-bestaetigt', '/wrnk'],
  ])('has no motion around the login: %s → %s', (from, to) => {
    expect(pageMotion({ from, to })).toBeNull()
    expect(pageMotion({ from, to, history: 'back' })).toBeNull()
  })

  it('has no motion for redirects', () => {
    expect(pageMotion({ from: '/', to: '/admin/ladv-todos', redirected: true })).toBeNull()
  })
})
