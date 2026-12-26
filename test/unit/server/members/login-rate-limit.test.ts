import { describe, expect, it } from 'vitest'
import { registerLoginAttempt, type LoginAttemptStore } from '~~/server/members/login-rate-limit'

const MINUTE = 60 * 1000
const START = Date.UTC(2026, 0, 1, 12)

/** Wie der KV-Speicher, merkt sich aber jeden Schreibvorgang. Die TTL läuft nicht ab. */
function createStore() {
  const entries = new Map<string, { count: number, resetAt: number }>()
  const writes: { key: string, value: { count: number, resetAt: number }, ttl: number }[] = []
  const store: LoginAttemptStore = {
    getItem: async key => entries.get(key) ?? null,
    setItem: async (key, value, { ttl }) => {
      entries.set(key, value)
      writes.push({ key, value, ttl })
    },
  }
  return { store, writes }
}

async function attempts(store: LoginAttemptStore, count: number, now: number, ip = '203.0.113.1') {
  const results: boolean[] = []
  for (let i = 0; i < count; i++) results.push(await registerLoginAttempt(store, ip, now))
  return results
}

describe('registerLoginAttempt', () => {
  it('lets the 10th attempt through and refuses the 11th', async () => {
    const { store } = createStore()

    expect(await attempts(store, 11, START)).toEqual([...Array<boolean>(10).fill(true), false])
  })

  it('lets attempts through again from the moment the window ends, not a millisecond earlier', async () => {
    const { store } = createStore()
    await attempts(store, 10, START)

    expect(await registerLoginAttempt(store, '203.0.113.1', START + 5 * MINUTE - 1)).toBe(false)
    expect(await attempts(store, 11, START + 5 * MINUTE)).toEqual([...Array<boolean>(10).fill(true), false])
  })

  it('does not extend the window with further attempts', async () => {
    const { store } = createStore()
    await registerLoginAttempt(store, '203.0.113.1', START)
    await attempts(store, 9, START + 4 * MINUTE)
    await attempts(store, 3, START + 4 * MINUTE)

    expect(await registerLoginAttempt(store, '203.0.113.1', START + 5 * MINUTE)).toBe(true)
  })

  it('counts each IP on its own', async () => {
    const { store } = createStore()
    await attempts(store, 11, START, '203.0.113.1')

    expect(await registerLoginAttempt(store, '198.51.100.7', START)).toBe(true)
    expect(await registerLoginAttempt(store, '203.0.113.1', START)).toBe(false)
  })

  it('stores count and end of the window per IP, for the rest of the window in whole seconds', async () => {
    const { store, writes } = createStore()
    await registerLoginAttempt(store, '203.0.113.1', START)
    await registerLoginAttempt(store, '203.0.113.1', START + 100_500)

    expect(writes).toEqual([
      { key: 'login:ratelimit:203.0.113.1', value: { count: 1, resetAt: START + 300_000 }, ttl: 300 },
      { key: 'login:ratelimit:203.0.113.1', value: { count: 2, resetAt: START + 300_000 }, ttl: 200 },
    ])
  })

  it('writes nothing for a refused attempt', async () => {
    const { store, writes } = createStore()
    await attempts(store, 10, START)
    await attempts(store, 3, START + MINUTE)

    expect(writes).toHaveLength(10)
  })
})
