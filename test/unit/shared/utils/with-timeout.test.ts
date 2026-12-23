import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withTimeout } from '~~/shared/utils/with-timeout'

describe('withTimeout', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('gives up on something that never answers', async () => {
    const result = expect(withTimeout(new Promise(() => {}), 3000, 'service worker')).rejects.toThrow('service worker')
    await vi.advanceTimersByTimeAsync(3000)
    await result
  })

  it('passes on an answer that arrives in time', async () => {
    const answer = new Promise(resolve => setTimeout(resolve, 2999, 'ready'))
    const result = withTimeout(answer, 3000, 'service worker')
    await vi.advanceTimersByTimeAsync(2999)
    await expect(result).resolves.toBe('ready')
  })

  it('passes on a failure without waiting for the deadline', async () => {
    await expect(withTimeout(Promise.reject(new Error('denied')), 3000, 'service worker')).rejects.toThrow('denied')
  })

  it('hands over an answer that arrives after the deadline', async () => {
    const onLate = vi.fn()
    const answer = new Promise(resolve => setTimeout(resolve, 5000, 'ready'))
    const result = expect(withTimeout(answer, 3000, 'service worker', onLate)).rejects.toThrow('service worker')
    await vi.advanceTimersByTimeAsync(3000)
    await result
    expect(onLate).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(2000)
    expect(onLate).toHaveBeenCalledExactlyOnceWith('ready')
  })

  it('has nothing to hand over after an answer in time or a late failure', async () => {
    const onLate = vi.fn()
    await withTimeout(Promise.resolve('ready'), 3000, 'service worker', onLate)

    const failure = new Promise((_, reject) => setTimeout(reject, 5000, new Error('denied')))
    const result = expect(withTimeout(failure, 3000, 'service worker', onLate)).rejects.toThrow('service worker')
    await vi.advanceTimersByTimeAsync(5000)
    await result
    expect(onLate).not.toHaveBeenCalled()
  })
})
