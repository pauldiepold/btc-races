import { describe, expect, it } from 'vitest'
import type { CommentReaction } from '~~/shared/types/threads'
import { canReact, ownEmojis, quickReactions, reactionNames, reactionTags, withReaction, withReactionChanges } from '~~/shared/utils/threads/comment-reactions'

const ROBIN = { userId: 1, name: 'Robin T.' }
const NOA = { userId: 2, name: 'Noa W.' }
const SASCHA = { userId: 3, name: 'Sascha P.' }

describe('reactionTags', () => {
  it('gives count and own participation per emoji, in the given order', () => {
    const reactions: CommentReaction[] = [
      { emoji: '🎉', members: [NOA, ROBIN, SASCHA] },
      { emoji: '👍', members: [NOA] },
      { emoji: '💪', members: [ROBIN] },
    ]

    expect(reactionTags(reactions, ROBIN.userId)).toEqual([
      { emoji: '🎉', count: 3, own: true, names: ['Du', 'Noa W.', 'Sascha P.'], label: '🎉, 3 Reaktionen, auch von dir' },
      { emoji: '👍', count: 1, own: false, names: ['Noa W.'], label: '👍, 1 Reaktion' },
      { emoji: '💪', count: 1, own: true, names: ['Du'], label: '💪, 1 Reaktion, von dir' },
    ])
  })

  it('marks none as own when logged out', () => {
    expect(reactionTags([{ emoji: '👍', members: [NOA] }], null)[0]!.own).toBe(false)
  })

  it('is empty without reactions', () => {
    expect(reactionTags([], ROBIN.userId)).toEqual([])
  })
})

describe('reactionNames', () => {
  it('names everyone who reacted with the emoji, in the order they did', () => {
    expect(reactionNames({ emoji: '🎉', members: [NOA, ROBIN, SASCHA] }, null)).toEqual(['Noa W.', 'Robin T.', 'Sascha P.'])
  })

  it('puts yourself first as "Du"', () => {
    expect(reactionNames({ emoji: '🎉', members: [NOA, SASCHA, ROBIN] }, ROBIN.userId)).toEqual(['Du', 'Noa W.', 'Sascha P.'])
  })

  it('calls members without a name "Unbekannt"', () => {
    expect(reactionNames({ emoji: '🎉', members: [{ userId: 9, name: null }] }, ROBIN.userId)).toEqual(['Unbekannt'])
  })
})

describe('quickReactions', () => {
  it('always offers the five quick emojis and marks your own', () => {
    const reactions = [{ emoji: '\u2764\uFE0F', members: [ROBIN] }, { emoji: '👍', members: [NOA] }]

    expect(quickReactions(reactions, ROBIN.userId)).toEqual([
      { emoji: '👍', own: false },
      { emoji: '\u2764\uFE0F', own: true },
      { emoji: '😂', own: false },
      { emoji: '🎉', own: false },
      { emoji: '💪', own: false },
    ])
  })
})

describe('ownEmojis', () => {
  it('lists the emojis you reacted with yourself', () => {
    const reactions = [{ emoji: '🍰', members: [NOA, ROBIN] }, { emoji: '👍', members: [NOA] }]

    expect(ownEmojis(reactions, ROBIN.userId)).toEqual(['🍰'])
    expect(ownEmojis(reactions, null)).toEqual([])
  })
})

describe('withReaction', () => {
  it('appends a new emoji at the end', () => {
    expect(withReaction([{ emoji: '👍', members: [NOA] }], '🎉', ROBIN, true)).toEqual([
      { emoji: '👍', members: [NOA] },
      { emoji: '🎉', members: [ROBIN] },
    ])
  })

  it('joins an existing emoji', () => {
    expect(withReaction([{ emoji: '👍', members: [NOA] }], '👍', ROBIN, true))
      .toEqual([{ emoji: '👍', members: [NOA, ROBIN] }])
  })

  it('takes back only your own reaction', () => {
    expect(withReaction([{ emoji: '👍', members: [NOA, ROBIN] }], '👍', ROBIN, false))
      .toEqual([{ emoji: '👍', members: [NOA] }])
  })

  it('removes the emoji with its last reaction', () => {
    expect(withReaction([{ emoji: '👍', members: [ROBIN] }, { emoji: '🎉', members: [NOA] }], '👍', ROBIN, false))
      .toEqual([{ emoji: '🎉', members: [NOA] }])
  })

  it('changes nothing when the state already matches', () => {
    const reactions = [{ emoji: '👍', members: [ROBIN] }]

    expect(withReaction(reactions, '👍', ROBIN, true)).toEqual(reactions)
    expect(withReaction(reactions, '🎉', ROBIN, false)).toEqual(reactions)
  })

  it('does not mutate the given state', () => {
    const reactions = [{ emoji: '👍', members: [NOA] }]

    withReaction(reactions, '👍', ROBIN, true)

    expect(reactions).toEqual([{ emoji: '👍', members: [NOA] }])
  })
})

describe('withReactionChanges', () => {
  const comment = (id: number, reactions: CommentReaction[] = [], deletedAt: Date | null = null) => ({ id, deletedAt, reactions })

  it('applies each change to its own comment, in order', () => {
    const comments = [comment(1, [{ emoji: '👍', members: [NOA, ROBIN] }]), comment(2), comment(3)]

    expect(withReactionChanges(comments, [
      { commentId: 1, emoji: '👍', active: false },
      { commentId: 2, emoji: '🎉', active: true },
      { commentId: 1, emoji: '💪', active: true },
    ], ROBIN)).toEqual([
      comment(1, [{ emoji: '👍', members: [NOA] }, { emoji: '💪', members: [ROBIN] }]),
      comment(2, [{ emoji: '🎉', members: [ROBIN] }]),
      comment(3),
    ])
  })

  it('leaves deleted comments alone', () => {
    const comments = [comment(1, [], new Date('2026-01-02'))]

    expect(withReactionChanges(comments, [{ commentId: 1, emoji: '👍', active: true }], ROBIN)).toEqual(comments)
  })

  it('returns the same list without changes', () => {
    const comments = [comment(1)]

    expect(withReactionChanges(comments, [], ROBIN)).toBe(comments)
  })
})

describe('canReact', () => {
  const live = { deletedAt: null }
  const deleted = { deletedAt: '2026-01-02T10:00:00Z' }

  it('allows reactions to a comment in a thread', () => {
    expect(canReact(live, live)).toBe(true)
  })

  it('refuses them on deleted comments, in deleted threads and before the thread is loaded', () => {
    expect(canReact(deleted, live)).toBe(false)
    expect(canReact(live, deleted)).toBe(false)
    expect(canReact(live, null)).toBe(false)
  })
})
