import { describe, expect, it } from 'vitest'
import { hintsAtLostSession } from '~~/shared/utils/lost-session'

const ORIGIN = 'https://app.example'

describe('hintsAtLostSession', () => {
  it('notices when the own API refuses a request for lack of a session', () => {
    expect(hintsAtLostSession({ status: 401, url: `${ORIGIN}/api/me/registrations?x=1` }, ORIGIN)).toBe(true)
  })

  it('notices when an event page or list only shows what guests see', () => {
    expect(hintsAtLostSession({ status: 200, url: `${ORIGIN}/api/events`, guestView: true }, ORIGIN)).toBe(true)
  })

  it('notices when an event is missing that guests must not see', () => {
    expect(hintsAtLostSession({ status: 404, url: `${ORIGIN}/api/events/abc` }, ORIGIN)).toBe(true)
  })

  it.each([
    ['a success', 200, `${ORIGIN}/api/events`],
    ['a missing permission', 403, `${ORIGIN}/api/admin/members`],
    ['a missing post', 404, `${ORIGIN}/api/threads/1`],
    ['a page', 401, `${ORIGIN}/magic-link/abc`],
    ['another server', 401, 'https://other.example/api/events'],
    ['a response without an address', 401, ''],
  ])('ignores %s', (_, status, url) => {
    expect(hintsAtLostSession({ status, url }, ORIGIN)).toBe(false)
  })
})
