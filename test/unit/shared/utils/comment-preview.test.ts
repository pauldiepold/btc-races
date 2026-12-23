import { describe, expect, it } from 'vitest'
import { commentAuthorLabel, commentPreview } from '~~/shared/utils/comment-preview'

const ME = 1

let nextId = 1
function comment(userId: number | null, extra: { authorName?: string | null, pinnedAt?: Date, deletedAt?: Date } = {}) {
  return { id: nextId++, userId, authorName: 'Alex Beispiel', pinnedAt: null, deletedAt: null, ...extra }
}
const gone = { deletedAt: new Date('2026-05-02T10:00:00Z') }
const pinnedAt = new Date('2026-05-01T10:00:00Z')

const preview = (comments: ReturnType<typeof comment>[]) => commentPreview({ comments, ownUserId: ME })

describe('commentPreview', () => {
  it('shows the pinned and the newest comment', () => {
    const pinned = comment(2, { pinnedAt })
    const newest = comment(3)
    expect(preview([comment(2), pinned, comment(ME), newest])).toMatchObject({
      pinned,
      latest: { comment: newest, author: 'Alex Beispiel' },
      label: 'Alle 4 Kommentare',
    })
  })

  it('ignores deleted comments', () => {
    const newest = comment(2)
    expect(preview([comment(3), comment(2, { pinnedAt, ...gone }), newest, comment(3, gone)])).toMatchObject({
      pinned: null,
      latest: { comment: newest },
      label: 'Alle 2 Kommentare',
    })
  })

  it('introduces the member\'s own comment with „Du“', () => {
    expect(preview([comment(2), comment(ME)]).latest?.author).toBe('Du')
  })

  it('copes with authors who no longer exist', () => {
    expect(preview([comment(null, { authorName: null })]).latest?.author).toBe('Unbekannt')
    expect(commentPreview({ comments: [comment(null, { authorName: null })], ownUserId: null }).latest?.author)
      .toBe('Unbekannt')
  })

  it('shows a comment only once if the newest is also the pinned one', () => {
    const pinned = comment(2, { pinnedAt })
    expect(preview([comment(3), pinned])).toMatchObject({ pinned, latest: null, label: 'Alle 2 Kommentare' })
  })

  it('uses the singular for a single comment', () => {
    expect(preview([comment(2)]).label).toBe('1 Kommentar')
  })

  it('invites to write the first comment if there is none', () => {
    const empty = { pinned: null, latest: null, label: 'Ersten Kommentar schreiben' }
    expect(preview([])).toEqual(empty)
    expect(preview([comment(2, gone)])).toEqual(empty)
  })
})

describe('commentAuthorLabel', () => {
  it.each([
    ['another member', 2, 'Robin', ME, 'Robin'],
    ['the member', ME, 'Mira', ME, 'Du'],
    ['someone who no longer exists', null, null, ME, 'Unbekannt'],
    ['someone who no longer exists, without a session', null, null, null, 'Unbekannt'],
  ])('names %s', (_, userId, name, ownUserId, expected) => {
    expect(commentAuthorLabel(userId, name, ownUserId)).toBe(expected)
  })
})
