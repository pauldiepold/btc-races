import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { requireTurnstilePass } from '~~/server/utils/turnstile-check'

describe('requireTurnstilePass', () => {
  const log = vi.spyOn(console, 'error')

  beforeEach(() => {
    log.mockImplementation(() => {})
    vi.stubGlobal('createError', (options: { statusCode: number, message: string }) =>
      Object.assign(new Error(options.message), { statusCode: options.statusCode }))
  })
  afterEach(() => {
    log.mockReset()
    vi.unstubAllGlobals()
  })

  it('lets a confirmed token through', async () => {
    await expect(requireTurnstilePass(async () => ({ success: true }))).resolves.toBeUndefined()
    expect(log).not.toHaveBeenCalled()
  })

  it('refuses a rejected token and asks to try again', async () => {
    const check = requireTurnstilePass(async () => ({ 'success': false, 'error-codes': ['timeout-or-duplicate'] }))

    await expect(check).rejects.toMatchObject({
      statusCode: 403,
      message: 'Die Sicherheitsprüfung hat nicht geklappt. Bitte versuche es noch einmal.',
    })
  })

  it('refuses the login and logs the reason when the secret key is wrong', async () => {
    const check = requireTurnstilePass(async () => ({ 'success': false, 'error-codes': ['invalid-input-secret'] }))

    await expect(check).rejects.toMatchObject({ statusCode: 403 })
    expect(log).toHaveBeenCalledWith(expect.stringContaining('invalid-input-secret'))
  })

  it('refuses the login when Cloudflare cannot be reached, without logging the request', async () => {
    const failure = Object.assign(new Error('fetch failed'), { options: { body: 'secret=geheim' } })
    const check = requireTurnstilePass(async () => {
      throw failure
    })

    await expect(check).rejects.toMatchObject({
      statusCode: 503,
      message: 'Die Sicherheitsprüfung ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.',
    })
    expect(log).toHaveBeenCalledWith(expect.stringContaining('fetch failed'))
    expect(JSON.stringify(log.mock.calls)).not.toContain('geheim')
  })
})
