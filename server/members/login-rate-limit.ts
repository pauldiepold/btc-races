const RATE_LIMIT_MAX = 10
const RATE_LIMIT_TTL = 300 // 5 Minuten

interface Attempts {
  count: number
  resetAt: number
}

/** Der Teil des KV-Speichers, den die Begrenzung braucht. */
export interface LoginAttemptStore {
  getItem: (key: string) => Promise<Attempts | null>
  setItem: (key: string, value: Attempts, options: { ttl: number }) => Promise<void>
}

/**
 * Zählt einen Login-Versuch: höchstens 10 je IP in 5 Minuten, festes Zeitfenster.
 * `false` heißt abgelehnt. Abgelehnte Versuche schreiben nichts.
 */
export async function registerLoginAttempt(store: LoginAttemptStore, ip: string, now: number): Promise<boolean> {
  const key = `login:ratelimit:${ip}`
  const record = await store.getItem(key)

  if (!record || now >= record.resetAt) {
    await store.setItem(key, { count: 1, resetAt: now + RATE_LIMIT_TTL * 1000 }, { ttl: RATE_LIMIT_TTL })
    return true
  }

  if (record.count >= RATE_LIMIT_MAX) return false

  await store.setItem(key, { count: record.count + 1, resetAt: record.resetAt }, { ttl: Math.ceil((record.resetAt - now) / 1000) })
  return true
}
