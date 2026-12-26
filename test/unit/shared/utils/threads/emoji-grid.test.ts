import { describe, expect, it } from 'vitest'
import { emojiGridTarget } from '~~/shared/utils/threads/emoji-grid'

// Zwei Gruppen in vier Spalten:
//  0 1 2 3
//  4 5
//  ---
//  6 7 8 9
//  10
const SIZES = [6, 5]
const move = (from: number, key: string) => emojiGridTarget(SIZES, 4, from, key)

describe('emojiGridTarget', () => {
  it('moves sideways, also across rows and groups', () => {
    expect(move(3, 'ArrowRight')).toBe(4)
    expect(move(5, 'ArrowRight')).toBe(6)
    expect(move(6, 'ArrowLeft')).toBe(5)
  })

  it('moves up and down in the same column', () => {
    expect(move(1, 'ArrowDown')).toBe(5)
    expect(move(5, 'ArrowUp')).toBe(1)
    expect(move(5, 'ArrowDown')).toBe(7)
    expect(move(7, 'ArrowUp')).toBe(5)
  })

  it('takes the last emoji of a shorter row', () => {
    expect(move(3, 'ArrowDown')).toBe(5)
    expect(move(9, 'ArrowUp')).toBe(5)
    expect(move(9, 'ArrowDown')).toBe(10)
  })

  it('stays at the edges', () => {
    expect(move(0, 'ArrowLeft')).toBe(0)
    expect(move(10, 'ArrowRight')).toBe(10)
    expect(move(10, 'ArrowDown')).toBe(10)
    expect(move(2, 'ArrowUp')).toBe(2)
  })

  it('jumps to both ends', () => {
    expect(move(7, 'Home')).toBe(0)
    expect(move(1, 'End')).toBe(10)
  })

  it('leaves other keys alone', () => {
    expect(move(1, 'Enter')).toBeNull()
  })
})
