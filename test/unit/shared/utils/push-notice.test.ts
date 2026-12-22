import { describe, expect, it } from 'vitest'
import { needsPushNotice, reservesPushNotice } from '~~/shared/utils/push-notice'

const without = { loggedIn: true, supported: true, subscribed: false, dismissed: false }

describe('needsPushNotice', () => {
  it('asks a member whose browser supports push and has no subscription', () => {
    expect(needsPushNotice(without)).toBe(true)
  })

  it.each([
    ['a guest', { loggedIn: false }],
    ['a browser without push', { supported: false }],
    ['someone already subscribed', { subscribed: true }],
    ['someone who dismissed the notice', { dismissed: true }],
  ])('stays silent for %s', (_, change) => {
    expect(needsPushNotice({ ...without, ...change })).toBe(false)
  })
})

describe('reservesPushNotice', () => {
  const visit = { known: true, needed: true, returning: false, shownBefore: false }

  it('gives the notice its row when the need is known as the list is built', () => {
    expect(reservesPushNotice(visit)).toBe(true)
  })

  it('leaves the row out while the browser has not answered yet', () => {
    expect(reservesPushNotice({ ...visit, known: false })).toBe(false)
  })

  it('leaves the row out when nothing has to be asked', () => {
    expect(reservesPushNotice({ ...visit, needed: false })).toBe(false)
  })

  it('adds no row on the way back, so the list stays where it was', () => {
    expect(reservesPushNotice({ ...visit, returning: true })).toBe(false)
  })

  it('keeps the row on the way back if the list had it before', () => {
    expect(reservesPushNotice({ ...visit, returning: true, shownBefore: true })).toBe(true)
  })

  it('drops the row on the way back once it is no longer needed', () => {
    expect(reservesPushNotice({ ...visit, returning: true, shownBefore: true, needed: false })).toBe(false)
  })
})
