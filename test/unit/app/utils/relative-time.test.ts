import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { relativeTime } from '~~/app/utils/relative-time'

const NOW = new Date('2026-06-15T12:00:00Z')

describe('relativeTime', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const ago = (ms: number) => new Date(NOW.getTime() - ms)

  it('shows seconds for very recent timestamps', () => {
    expect(relativeTime(ago(30_000))).toBe('vor 30 Sekunden')
  })

  it('shows minutes below one hour', () => {
    expect(relativeTime(ago(5 * 60_000))).toBe('vor 5 Minuten')
  })

  it('shows hours below one day', () => {
    expect(relativeTime(ago(3 * 3_600_000))).toBe('vor 3 Stunden')
  })

  it('uses natural wording for yesterday', () => {
    expect(relativeTime(ago(86_400_000))).toBe('gestern')
  })

  it('shows days below 30 days', () => {
    expect(relativeTime(ago(10 * 86_400_000))).toBe('vor 10 Tagen')
  })

  it('shows months below one year', () => {
    expect(relativeTime(ago(90 * 86_400_000))).toBe('vor 3 Monaten')
  })

  it('shows years beyond 365 days', () => {
    expect(relativeTime(ago(800 * 86_400_000))).toBe('vor 2 Jahren')
  })

  it('accepts ISO strings and future dates', () => {
    expect(relativeTime('2026-06-15T12:10:00Z')).toBe('in 10 Minuten')
  })
})
