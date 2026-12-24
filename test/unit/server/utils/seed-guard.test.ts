import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { requireSeedAllowed } from '~~/server/utils/seed-guard'

let isLive: boolean

beforeEach(() => {
  vi.stubGlobal('useRuntimeConfig', () => ({ public: { isLive } }))
  vi.stubGlobal('createError', (opts: { statusCode: number, statusMessage: string }) =>
    Object.assign(new Error(opts.statusMessage), opts))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('requireSeedAllowed', () => {
  it('rejects seeding with 403 on the live deployment', () => {
    isLive = true
    expect(() => requireSeedAllowed({} as never)).toThrowError(
      expect.objectContaining({ statusCode: 403 }),
    )
  })

  it('allows seeding locally and on preview', () => {
    isLive = false
    expect(() => requireSeedAllowed({} as never)).not.toThrow()
  })
})
