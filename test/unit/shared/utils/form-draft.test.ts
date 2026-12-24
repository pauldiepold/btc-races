import { describe, expect, it } from 'vitest'
import { clearDrafts, createPendingSends, draftLabel, draftStorageKey } from '~~/shared/utils/form-draft'
import { createStorage } from '../../../helpers/storage'

describe('clearDrafts', () => {
  it('removes the drafts of Beiträge and events and nothing else', () => {
    const storage = createStorage({
      'nuxt-color-mode': 'dark',
      [draftStorageKey('thread', 7, 'new')]: '{}',
      [draftStorageKey('event', 7, '12')]: '{}',
      [draftStorageKey('event', 8, '13')]: '{}',
    })
    clearDrafts(storage)
    expect(storage.length).toBe(1)
    expect(storage.getItem('nuxt-color-mode')).toBe('dark')
  })
})

describe('sending while the page may be left and opened again', () => {
  /** Anfrage, deren Antwort der Test bestimmt. */
  function openRequest() {
    let succeed!: (id: number) => void
    let fail!: (error: Error) => void
    const response = new Promise<number>((resolve, reject) => {
      succeed = resolve
      fail = reject
    })
    return { request: () => response, succeed, fail }
  }

  it('knows a running request until it succeeds', async () => {
    const sends = createPendingSends()
    const { request, succeed } = openRequest()
    const sent = sends.run('new', request)
    const outcome = sends.outcome('new')
    expect(outcome).not.toBeNull()
    succeed(12)
    expect(await sent).toBe(12)
    expect(await outcome).toBe(true)
    expect(sends.outcome('new')).toBeNull()
  })

  it('passes a failure to the sender and frees the draft for another try', async () => {
    const sends = createPendingSends()
    const { request, fail } = openRequest()
    const sent = sends.run('new', request)
    const outcome = sends.outcome('new')
    fail(new Error('offline'))
    await expect(sent).rejects.toThrow('offline')
    expect(await outcome).toBe(false)
    expect(await sends.run('new', async () => 13)).toBe(13)
  })

  it('never sends the same draft twice at once', async () => {
    const sends = createPendingSends()
    const { request, succeed } = openRequest()
    const sent = sends.run('new', request)
    let repeated = false
    await expect(sends.run('new', async () => {
      repeated = true
    })).rejects.toThrow()
    expect(repeated).toBe(false)
    succeed(12)
    await sent
  })

  it('keeps drafts apart', async () => {
    const sends = createPendingSends()
    const { request, succeed } = openRequest()
    const sent = sends.run('new', request)
    expect(sends.outcome('12')).toBeNull()
    expect(await sends.run('12', async () => 'ok')).toBe('ok')
    succeed(1)
    await sent
  })
})

describe('draftLabel', () => {
  // 8. Mai 2026, 23:30 in Berlin
  const now = new Date('2026-05-08T21:30:00Z')

  it.each([
    ['2026-05-08T07:05:00Z', 'Entwurf von heute, 09:05'],
    ['2026-05-07T22:00:00Z', 'Entwurf von heute, 00:00'],
    ['2026-05-07T19:14:00Z', 'Entwurf von gestern, 21:14'],
    ['2026-05-05T19:14:00Z', 'Entwurf vom 5. Mai, 21:14'],
    ['2025-12-31T17:20:00Z', 'Entwurf vom 31. Dezember 2025, 18:20'],
  ])('%s → %s', (savedAt, label) => {
    expect(draftLabel(savedAt, now)).toBe(label)
  })
})
