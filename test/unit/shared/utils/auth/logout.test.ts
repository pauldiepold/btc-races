import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runLogout } from '~~/shared/utils/auth/logout'

/** Gerät und Server nachgestellt: `log` hält fest, was in welcher Reihenfolge fertig wurde. */
function setup() {
  const log: string[] = []
  const step = (name: string) => async () => {
    await Promise.resolve()
    log.push(name)
  }
  return {
    log,
    steps: {
      isCancelled: () => false,
      endPush: step('push off'),
      endSession: step('session ended'),
      clearMemberData: () => { log.push('member data cleared') },
      reload: () => { log.push('reloaded') },
    },
  }
}

const LOGGED_OUT = ['session ended', 'member data cleared', 'reloaded']

describe('runLogout', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('turns push off while the session still exists, then clears member data and reloads', async () => {
    const { log, steps } = setup()
    await runLogout(steps)
    expect(log).toEqual(['push off', ...LOGGED_OUT])
  })

  it('logs out even when push cannot be turned off', async () => {
    const { log, steps } = setup()
    await runLogout({ ...steps, endPush: () => Promise.reject(new Error('no service worker')) })
    expect(log).toEqual(LOGGED_OUT)
  })

  it('logs out after a short wait when turning push off hangs', async () => {
    const { log, steps } = setup()
    const done = runLogout({ ...steps, endPush: () => new Promise(() => {}) })
    await vi.advanceTimersByTimeAsync(1000)
    expect(log).toEqual([])
    await vi.advanceTimersByTimeAsync(2000)
    await done
    expect(log).toEqual(LOGGED_OUT)
  })

  it('keeps drafts and the page when the session cannot be ended, and can be tried again', async () => {
    const { log, steps } = setup()
    const offline = { ...steps, endSession: () => Promise.reject(new Error('offline')) }
    await expect(runLogout(offline)).rejects.toThrow('offline')
    expect(log).toEqual(['push off'])

    await runLogout(steps)
    expect(log).toEqual(['push off', 'push off', ...LOGGED_OUT])
  })

  it('stays logged in when cancelled while push is being turned off', async () => {
    const { log, steps } = setup()
    let cancelled = false
    const endPush = async () => {
      await steps.endPush()
      cancelled = true
    }
    await expect(runLogout({ ...steps, endPush, isCancelled: () => cancelled })).resolves.toBe(false)
    expect(log).toEqual(['push off'])
  })

  it('stays logged in when cancelled while turning push off hangs', async () => {
    const { log, steps } = setup()
    let cancelled = false
    const done = runLogout({ ...steps, endPush: () => new Promise(() => {}), isCancelled: () => cancelled })
    await vi.advanceTimersByTimeAsync(1000)
    cancelled = true
    await vi.advanceTimersByTimeAsync(2000)
    await expect(done).resolves.toBe(false)
    expect(log).toEqual([])
  })
})
