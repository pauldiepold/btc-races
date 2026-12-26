import { describe, it, expect } from 'vitest'
import { getRoom } from '~~/server/threads'

describe('ROOMS configuration', () => {
  it('marks the Ankündigungen room mandatory', () => {
    const room = getRoom('announcements')!
    expect(room.mandatory).toBe(true)
  })

  it('has no other mandatory room', () => {
    for (const slug of ['training', 'team', 'races', 'social'] as const) {
      const room = getRoom(slug)!
      expect(room.mandatory).toBe(false)
    }
  })
})

describe('getRoom', () => {
  it('returns the room config for a known slug', () => {
    expect(getRoom('training')?.slug).toBe('training')
  })

  it('returns undefined for an unknown slug', () => {
    expect(getRoom('nonsense')).toBeUndefined()
  })
})
