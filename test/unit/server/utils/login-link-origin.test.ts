import { describe, expect, it } from 'vitest'
import { loginLinkOrigin } from '~~/server/utils/login-link-origin'

const preview = { siteUrl: 'https://develop.btc-races.pages.dev', isLive: false }
const origin = (url: string, config = preview) => loginLinkOrigin(new URL(url), config)

describe('loginLinkOrigin', () => {
  it('leads back to the branch preview the login was requested on', () => {
    expect(origin('https://feat-x.btc-races.pages.dev/api/auth/login')).toBe('https://feat-x.btc-races.pages.dev')
  })

  it('always uses https on previews', () => {
    expect(origin('http://feat-x.btc-races.pages.dev/api/auth/login')).toBe('https://feat-x.btc-races.pages.dev')
  })

  it.each([
    'https://evil.example/api/auth/login',
    'https://btc-races.pages.dev.evil.example/api/auth/login',
    'https://evil-btc-races.pages.dev/api/auth/login',
  ])('ignores the foreign host of %s', (url) => {
    expect(origin(url)).toBe(preview.siteUrl)
  })

  it('keeps the site URL on the live deployment, whatever the host', () => {
    const live = { siteUrl: 'https://events.berlin-track-club.de', isLive: true }
    expect(origin('https://feat-x.btc-races.pages.dev/api/auth/login', live)).toBe(live.siteUrl)
  })

  it('keeps the site URL locally', () => {
    const local = { siteUrl: 'http://localhost:3000', isLive: false }
    expect(origin('http://127.0.0.1:3000/api/auth/login', local)).toBe(local.siteUrl)
  })
})
