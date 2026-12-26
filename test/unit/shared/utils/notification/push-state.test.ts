import { describe, expect, it } from 'vitest'
import { devicePushState, pushAfterInstall } from '~~/shared/utils/notification/push-state'

const off = {
  known: true,
  needsInstall: false,
  supported: true,
  denied: false,
  busy: false,
  granted: false,
  subscribed: false,
  serverMissing: false,
}
const on = { ...off, granted: true, subscribed: true }

describe('devicePushState', () => {
  it('is off without a subscription', () => {
    expect(devicePushState(off)).toBe('off')
    expect(devicePushState({ ...off, granted: true })).toBe('off')
  })

  it('is on once the browser is subscribed and allowed to notify', () => {
    expect(devicePushState(on)).toBe('on')
  })

  it('is off when the permission was reset, even if a subscription is left', () => {
    expect(devicePushState({ ...on, granted: false })).toBe('off')
  })

  it('is disconnected when the server does not know the subscription', () => {
    expect(devicePushState({ ...on, serverMissing: true })).toBe('disconnected')
  })

  it('stays off when connecting failed before the browser was subscribed', () => {
    expect(devicePushState({ ...off, granted: true, serverMissing: true })).toBe('off')
  })

  it('asks for the installed app on an iPhone, where Safari reports push as unsupported', () => {
    expect(devicePushState({ ...off, needsInstall: true, supported: false })).toBe('install')
  })

  it('shows the first case that applies', () => {
    const cases = [
      ['unknown', { known: false }],
      ['install', { needsInstall: true }],
      ['unsupported', { supported: false }],
      ['blocked', { denied: true }],
      ['busy', { busy: true }],
      ['disconnected', { serverMissing: true }],
    ] as const

    cases.forEach(([state], index) => {
      // Dieser Fall und alle danach treffen zu.
      const changes = cases.slice(index).map(([, change]) => change)
      expect(devicePushState(Object.assign({}, on, ...changes))).toBe(state)
    })
  })
})

describe('pushAfterInstall', () => {
  it('leaves guests out, they have no notification settings', () => {
    expect(pushAfterInstall({ loggedIn: false, state: 'off', enabled: false })).toBeNull()
    expect(pushAfterInstall({ loggedIn: false, state: 'on', enabled: true })).toBeNull()
  })

  it.each(['unknown', 'install', 'unsupported', 'blocked', 'off'] as const)('leads members to the settings while push is %s', (state) => {
    expect(pushAfterInstall({ loggedIn: true, state, enabled: false })).toBe('todo')
  })

  it('is done once push is on', () => {
    expect(pushAfterInstall({ loggedIn: true, state: 'on', enabled: true })).toBe('done')
  })

  it('stays done while an enabled device is checked against the server', () => {
    expect(pushAfterInstall({ loggedIn: true, state: 'busy', enabled: true })).toBe('done')
    expect(pushAfterInstall({ loggedIn: true, state: 'busy', enabled: false })).toBe('todo')
  })

  it('leads to the settings when the server does not know the device', () => {
    expect(pushAfterInstall({ loggedIn: true, state: 'disconnected', enabled: true })).toBe('todo')
  })
})
