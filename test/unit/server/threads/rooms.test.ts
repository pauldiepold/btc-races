import { describe, it, expect } from 'vitest'
import { ROOMS, getRoom } from '~~/server/threads'

describe('ROOMS configuration', () => {
  it('defines exactly the five club rooms in order', () => {
    expect(ROOMS.map(r => r.slug)).toEqual([
      'announcements',
      'races',
      'training',
      'social',
      'team',
    ])
  })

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

  it('gives every room a human-readable title', () => {
    expect(getRoom('announcements')?.title).toBe('Ankündigungen')
    expect(getRoom('training')?.title).toBe('Training')
    expect(getRoom('team')?.title).toBe('Sonstiges')
    expect(getRoom('races')?.title).toBe('Wettkampf')
    expect(getRoom('social')?.title).toBe('Social')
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
