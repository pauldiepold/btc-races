import { describe, expect, it } from 'vitest'
import { isEmojiComment } from '~~/shared/utils/threads/emoji-comment'

describe('isEmojiComment', () => {
  it.each(['🎉', '🎉🥳', '🎉🥳💪'])('accepts one to three emojis: %s', (text) => {
    expect(isEmojiComment(text)).toBe(true)
  })

  it('rejects four emojis', () => {
    expect(isEmojiComment('🎉🥳💪👍')).toBe(false)
  })

  it('ignores spaces and line breaks around and between emojis', () => {
    expect(isEmojiComment(' 🎉 🥳\n💪 ')).toBe(true)
  })

  it.each([
    ['skin tone', '👍🏽'],
    ['heart', '❤️'],
    ['heart on fire', '❤️‍🔥'],
    ['family', '👨‍👩‍👧‍👦'],
    ['runner with skin tone and gender', '🏃🏾‍♀️'],
    ['handshake with two skin tones', '🧑🏻‍🤝‍🧑🏿'],
    ['country flag', '🇩🇪'],
    ['flag of Scotland', '🏴󠁧󠁢󠁳󠁣󠁴󠁿'],
    ['pirate flag', '🏴‍☠️'],
    ['keycap', '1️⃣'],
  ])('counts a composed emoji as one: %s', (_name, emoji) => {
    expect(isEmojiComment(emoji)).toBe(true)
    expect(isEmojiComment(emoji.repeat(3))).toBe(true)
    expect(isEmojiComment(emoji.repeat(4))).toBe(false)
  })

  it.each(['', '  ', 'Super 🎉', '🎉!', '1', '123', '#', '©', '™', ':-)', '🇩'])('rejects anything else: "%s"', (text) => {
    expect(isEmojiComment(text)).toBe(false)
  })
})
