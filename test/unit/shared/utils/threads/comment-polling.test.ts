import { describe, it, expect } from 'vitest'
import { commentCursor, hasNewComment, mergeComments } from '~~/shared/utils/threads/comment-polling'

describe('commentCursor', () => {
  it('returns the latest updatedAt of the comments', () => {
    const comments = [
      { id: 1, createdAt: new Date('2026-05-30T10:00:00Z'), updatedAt: new Date('2026-05-30T10:00:00Z') },
      { id: 2, createdAt: new Date('2026-05-30T10:05:00Z'), updatedAt: new Date('2026-05-30T10:05:00Z') },
      // jünger editiert als angelegt — der Cursor folgt updatedAt, nicht createdAt
      { id: 3, createdAt: new Date('2026-05-30T10:02:00Z'), updatedAt: new Date('2026-05-30T10:20:00Z') },
    ]
    expect(commentCursor(comments)).toEqual(new Date('2026-05-30T10:20:00Z'))
  })

  it('returns undefined for an empty list', () => {
    expect(commentCursor([])).toBeUndefined()
  })

  it('parses ISO string dates (JSON-deserialised over the wire)', () => {
    const comments = [
      { id: 1, createdAt: '2026-05-30T10:00:00Z', updatedAt: '2026-05-30T10:00:00Z' },
      { id: 2, createdAt: '2026-05-30T10:05:00Z', updatedAt: '2026-05-30T10:05:00Z' },
    ]
    expect(commentCursor(comments)).toEqual(new Date('2026-05-30T10:05:00Z'))
  })
})

describe('mergeComments', () => {
  it('appends new comments, keeping ascending createdAt order', () => {
    const existing = [
      { id: 1, createdAt: new Date('2026-05-30T10:00:00Z'), updatedAt: new Date('2026-05-30T10:00:00Z') },
      { id: 2, createdAt: new Date('2026-05-30T10:05:00Z'), updatedAt: new Date('2026-05-30T10:05:00Z') },
    ]
    const incoming = [
      { id: 3, createdAt: new Date('2026-05-30T10:10:00Z'), updatedAt: new Date('2026-05-30T10:10:00Z') },
    ]
    expect(mergeComments(existing, incoming).map(c => c.id)).toEqual([1, 2, 3])
  })

  it('replaces by id when incoming overlaps existing (edit/delete/pin propagation)', () => {
    const existing = [
      { id: 1, createdAt: new Date('2026-05-30T10:00:00Z'), updatedAt: new Date('2026-05-30T10:00:00Z'), body: 'alt' },
      { id: 2, createdAt: new Date('2026-05-30T10:05:00Z'), updatedAt: new Date('2026-05-30T10:05:00Z'), body: 'alt' },
    ]
    const incoming = [
      { id: 2, createdAt: new Date('2026-05-30T10:05:00Z'), updatedAt: new Date('2026-05-30T10:20:00Z'), body: 'neu' },
      { id: 3, createdAt: new Date('2026-05-30T10:10:00Z'), updatedAt: new Date('2026-05-30T10:10:00Z'), body: 'neu' },
    ]
    const merged = mergeComments(existing, incoming)
    expect(merged.map(c => c.id)).toEqual([1, 2, 3])
    // Bestandskommentar 2 trägt jetzt den frischen Body — nicht den alten.
    expect(merged.find(c => c.id === 2)?.body).toBe('neu')
  })

  it('keeps createdAt order even when an edited comment has a newer updatedAt', () => {
    const existing = [
      { id: 1, createdAt: new Date('2026-05-30T10:00:00Z'), updatedAt: new Date('2026-05-30T10:00:00Z') },
      { id: 2, createdAt: new Date('2026-05-30T10:05:00Z'), updatedAt: new Date('2026-05-30T10:05:00Z') },
    ]
    const incoming = [
      { id: 1, createdAt: new Date('2026-05-30T10:00:00Z'), updatedAt: new Date('2026-05-30T10:30:00Z') },
    ]
    expect(mergeComments(existing, incoming).map(c => c.id)).toEqual([1, 2])
  })

  it('never replaces a comment with an older state (a slow poll answering after a refresh)', () => {
    const createdAt = '2026-05-30T10:00:00Z'
    const existing = [{ id: 1, createdAt, updatedAt: '2026-05-30T10:20:00Z', body: 'neu' }]
    const late = [{ id: 1, createdAt, updatedAt: '2026-05-30T10:10:00Z', body: 'alt' }]
    expect(mergeComments(existing, late).map(c => c.body)).toEqual(['neu'])
  })

  it('takes the incoming comment when both were updated in the same second', () => {
    const at = '2026-05-30T10:00:00Z'
    const merged = mergeComments([{ id: 1, createdAt: at, updatedAt: at, body: 'alt' }], [{ id: 1, createdAt: at, updatedAt: at, body: 'neu' }])
    expect(merged.map(c => c.body)).toEqual(['neu'])
  })

  it('returns the incoming comments when existing is empty', () => {
    const incoming = [
      { id: 1, createdAt: new Date('2026-05-30T10:00:00Z'), updatedAt: new Date('2026-05-30T10:00:00Z') },
      { id: 2, createdAt: new Date('2026-05-30T10:05:00Z'), updatedAt: new Date('2026-05-30T10:05:00Z') },
    ]
    expect(mergeComments([], incoming).map(c => c.id)).toEqual([1, 2])
  })
})

describe('hasNewComment', () => {
  const OWN = 1
  const OTHER = 2
  const comment = (id: number, userId: number | null = OTHER, deletedAt: string | null = null) => ({ id, userId, deletedAt })

  it('reports a comment someone else added', () => {
    expect(hasNewComment([comment(1)], [comment(1), comment(2)], OWN)).toBe(true)
  })

  it('reports the first comment of a thread', () => {
    expect(hasNewComment([], [comment(1)], OWN)).toBe(true)
  })

  it('ignores edits, pins and deletions of known comments', () => {
    const before = [comment(1), comment(2)]
    const after = [comment(1), comment(2, OTHER, '2026-05-30T10:20:00Z')]
    expect(hasNewComment(before, after, OWN)).toBe(false)
  })

  it('ignores own comments, sending them leads to the end anyway', () => {
    expect(hasNewComment([comment(1)], [comment(1), comment(2, OWN)], OWN)).toBe(false)
  })

  it('ignores a comment that was deleted before it arrived', () => {
    expect(hasNewComment([comment(1)], [comment(1), comment(2, OTHER, '2026-05-30T10:20:00Z')], OWN)).toBe(false)
  })

  it('finds a foreign comment that arrives together with an own one', () => {
    expect(hasNewComment([comment(1)], [comment(1), comment(2), comment(3, OWN)], OWN)).toBe(true)
  })
})
