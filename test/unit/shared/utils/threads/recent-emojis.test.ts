import { describe, expect, it } from 'vitest'
import { addRecentEmoji, clearRecentEmojis, readRecentEmojis } from '~~/shared/utils/threads/recent-emojis'
import { createStorage } from '../../../../helpers/storage'

const ROBIN = 1
const NOA = 2

describe('recent emojis', () => {
  it('lists the newest first, each only once', () => {
    const storage = createStorage()
    for (const emoji of ['🍰', '🚗', '🍰']) addRecentEmoji(storage, ROBIN, emoji)
    expect(readRecentEmojis(storage, ROBIN)).toEqual(['🍰', '🚗'])
  })

  it('keeps one row of eight', () => {
    const storage = createStorage()
    for (const emoji of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) addRecentEmoji(storage, ROBIN, emoji)
    expect(readRecentEmojis(storage, ROBIN)).toEqual(['9', '8', '7', '6', '5', '4', '3', '2'])
  })

  it('does not show them to another member on the same device', () => {
    const storage = createStorage()
    addRecentEmoji(storage, ROBIN, '🍰')
    expect(readRecentEmojis(storage, NOA)).toEqual([])
  })

  it('is empty when nothing or something unreadable is stored', () => {
    const storage = createStorage()
    expect(readRecentEmojis(storage, ROBIN)).toEqual([])
    addRecentEmoji(storage, ROBIN, '🍰')
    const key = storage.key(0)!
    for (const broken of ['{', '{"a":1}', 'null']) {
      storage.setItem(key, broken)
      expect(readRecentEmojis(storage, ROBIN)).toEqual([])
    }
    storage.setItem(key, '["🍰",7]')
    expect(readRecentEmojis(storage, ROBIN)).toEqual(['🍰'])
  })

  it('survives a device that stores nothing', () => {
    const full = { ...createStorage(), setItem: () => {
      throw new Error('full')
    } } as Storage
    expect(() => addRecentEmoji(full, ROBIN, '🍰')).not.toThrow()
  })

  it('clears those of all members and nothing else', () => {
    const storage = createStorage({ other: 'stays' })
    addRecentEmoji(storage, ROBIN, '🍰')
    addRecentEmoji(storage, NOA, '🚗')
    clearRecentEmojis(storage)
    expect(storage.length).toBe(1)
    expect(storage.getItem('other')).toBe('stays')
  })
})
