import { describe, expect, it } from 'vitest'
import type { CommentReaction } from '~~/shared/types/threads'
import { ownEmojis, quickReactions, reactionNames, reactionTags, withReaction } from '~~/shared/utils/comment-reactions'

const ROBIN = { userId: 1, name: 'Robin T.' }
const NOA = { userId: 2, name: 'Noa W.' }
const SASCHA = { userId: 3, name: 'Sascha P.' }

describe('reactionTags', () => {
  it('nennt je Emoji Anzahl und eigene Beteiligung, in der gelieferten Reihenfolge', () => {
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

  it('kennt ohne Anmeldung keine eigenen', () => {
    expect(reactionTags([{ emoji: '👍', members: [NOA] }], null)[0]!.own).toBe(false)
  })

  it('ist ohne Reaktionen leer', () => {
    expect(reactionTags([], ROBIN.userId)).toEqual([])
  })
})

describe('reactionNames', () => {
  it('nennt alle, die mit dem Emoji reagiert haben, in der Reihenfolge der Vergabe', () => {
    expect(reactionNames({ emoji: '🎉', members: [NOA, ROBIN, SASCHA] }, null)).toEqual(['Noa W.', 'Robin T.', 'Sascha P.'])
  })

  it('stellt einen selbst als „Du“ an den Anfang', () => {
    expect(reactionNames({ emoji: '🎉', members: [NOA, SASCHA, ROBIN] }, ROBIN.userId)).toEqual(['Du', 'Noa W.', 'Sascha P.'])
  })

  it('nennt Mitglieder ohne Namen „Unbekannt“', () => {
    expect(reactionNames({ emoji: '🎉', members: [{ userId: 9, name: null }] }, ROBIN.userId)).toEqual(['Unbekannt'])
  })
})

describe('quickReactions', () => {
  it('bietet immer die fünf schnellen Emojis an und markiert die eigenen', () => {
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
  it('nennt die Emojis, mit denen man selbst reagiert hat', () => {
    const reactions = [{ emoji: '🍰', members: [NOA, ROBIN] }, { emoji: '👍', members: [NOA] }]

    expect(ownEmojis(reactions, ROBIN.userId)).toEqual(['🍰'])
    expect(ownEmojis(reactions, null)).toEqual([])
  })
})

describe('withReaction', () => {
  it('hängt ein neues Emoji hinten an', () => {
    expect(withReaction([{ emoji: '👍', members: [NOA] }], '🎉', ROBIN, true)).toEqual([
      { emoji: '👍', members: [NOA] },
      { emoji: '🎉', members: [ROBIN] },
    ])
  })

  it('reagiert bei einem vorhandenen Emoji mit', () => {
    expect(withReaction([{ emoji: '👍', members: [NOA] }], '👍', ROBIN, true))
      .toEqual([{ emoji: '👍', members: [NOA, ROBIN] }])
  })

  it('nimmt nur die eigene Reaktion zurück', () => {
    expect(withReaction([{ emoji: '👍', members: [NOA, ROBIN] }], '👍', ROBIN, false))
      .toEqual([{ emoji: '👍', members: [NOA] }])
  })

  it('entfernt das Emoji mit der letzten Reaktion', () => {
    expect(withReaction([{ emoji: '👍', members: [ROBIN] }, { emoji: '🎉', members: [NOA] }], '👍', ROBIN, false))
      .toEqual([{ emoji: '🎉', members: [NOA] }])
  })

  it('ändert nichts, wenn der Stand schon stimmt', () => {
    const reactions = [{ emoji: '👍', members: [ROBIN] }]

    expect(withReaction(reactions, '👍', ROBIN, true)).toEqual(reactions)
    expect(withReaction(reactions, '🎉', ROBIN, false)).toEqual(reactions)
  })

  it('lässt den übergebenen Stand unverändert', () => {
    const reactions = [{ emoji: '👍', members: [NOA] }]

    withReaction(reactions, '👍', ROBIN, true)

    expect(reactions).toEqual([{ emoji: '👍', members: [NOA] }])
  })
})
