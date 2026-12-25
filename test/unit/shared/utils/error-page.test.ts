import { describe, it, expect } from 'vitest'
import { hasPreviousPage, isNotFound } from '~~/shared/utils/error-page'

const origin = 'https://app.example'
const start = { routerBack: null, referrer: '', origin, historyLength: 1, current: '/gibt/es/nicht' }

describe('hasPreviousPage', () => {
  it('has none when the address was opened directly', () => {
    expect(hasPreviousPage(start)).toBe(false)
    expect(hasPreviousPage({ ...start, routerBack: undefined, historyLength: 5 })).toBe(false)
  })

  it.each(['/', '/?art=training', '/profil/benachrichtigungen', '/abc123/kommentare'])('goes back to %s inside the app', (routerBack) => {
    expect(hasPreviousPage({ ...start, routerBack, historyLength: 2 })).toBe(true)
  })

  it('recognises the previous page when the browser loaded the unknown address itself', () => {
    expect(hasPreviousPage({ ...start, referrer: `${origin}/beitraege/42`, historyLength: 2 })).toBe(true)
  })

  it('does not lead back to another website', () => {
    expect(hasPreviousPage({ ...start, referrer: 'https://other.example/', historyLength: 2 })).toBe(false)
    expect(hasPreviousPage({ ...start, referrer: `${origin}.evil.example/`, historyLength: 2 })).toBe(false)
  })

  it('has none in a new tab, even when a page of the app opened it', () => {
    expect(hasPreviousPage({ ...start, referrer: `${origin}/beitraege/42`, historyLength: 1 })).toBe(false)
  })

  it('does not lead back to a login page, which would only forward again', () => {
    expect(hasPreviousPage({ ...start, routerBack: '/link-gesendet?redirect=%2Fgibt', historyLength: 3 })).toBe(false)
    expect(hasPreviousPage({ ...start, referrer: `${origin}/?redirect=%2Fgibt`, historyLength: 3 })).toBe(false)
    expect(hasPreviousPage({ ...start, routerBack: '/login/abgelaufen?redirect=%2Fgibt', historyLength: 3 })).toBe(false)
  })

  it('does not lead back to the page that just failed', () => {
    expect(hasPreviousPage({ ...start, routerBack: '/gibt/es/nicht?a=1', historyLength: 2 })).toBe(false)
  })
})

describe('isNotFound', () => {
  it('recognises 404, also as text from the server', () => {
    expect(isNotFound({ statusCode: 404 })).toBe(true)
    expect(isNotFound({ status: 404 })).toBe(true)
    expect(isNotFound({ statusCode: '404' })).toBe(true)
  })

  it('treats everything else as a failure', () => {
    expect(isNotFound({ statusCode: 500 })).toBe(false)
    expect(isNotFound({})).toBe(false)
    expect(isNotFound(undefined)).toBe(false)
  })
})
