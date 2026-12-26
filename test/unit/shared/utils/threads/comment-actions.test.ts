import { describe, it, expect } from 'vitest'
import { buildCommentActions } from '~~/shared/utils/threads/comment-actions'

type Input = Parameters<typeof buildCommentActions>[0]

function input(overrides: Partial<Input> = {}): Input {
  return {
    comment: { deletedAt: null, pinnedAt: null },
    isOwn: false,
    canPin: false,
    canModerate: false,
    isThreadAuthor: false,
    threadDeleted: false,
    hasPinned: false,
    hasReactions: false,
    ...overrides,
  }
}

const kinds = (i: Input) => buildCommentActions(i).map(a => a.kind)

describe('buildCommentActions', () => {
  it('fremdes Mitglied: Antworten und Kopieren', () => {
    expect(kinds(input())).toEqual(['reply', 'copy'])
  })

  it('eigener Kommentar: Bearbeiten, Kopieren, Löschen', () => {
    expect(kinds(input({ isOwn: true }))).toEqual(['reply', 'edit', 'copy', 'delete'])
  })

  it('Admin auf fremdem Kommentar: Anheften, Kopieren, Löschen (kein Bearbeiten)', () => {
    expect(kinds(input({ canPin: true, canModerate: true }))).toEqual(['reply', 'pin', 'copy', 'delete'])
  })

  it('Admin auf eigenem Kommentar: alles in fester Reihenfolge', () => {
    expect(kinds(input({ canPin: true, canModerate: true, isOwn: true }))).toEqual(['reply', 'pin', 'edit', 'copy', 'delete'])
  })

  it('Thread-Autor (kein Admin) auf fremdem Kommentar: Anheften, Kopieren', () => {
    expect(kinds(input({ isThreadAuthor: true }))).toEqual(['reply', 'pin', 'copy'])
  })

  it('Thread-Autor mit eigenem Kommentar: Anheften, Bearbeiten, Kopieren, Löschen', () => {
    expect(kinds(input({ isThreadAuthor: true, isOwn: true }))).toEqual(['reply', 'pin', 'edit', 'copy', 'delete'])
  })

  it('angehefteter Kommentar bietet Lösen statt Anheften', () => {
    expect(kinds(input({ canPin: true, canModerate: true, comment: { deletedAt: null, pinnedAt: new Date() } })))
      .toEqual(['reply', 'unpin', 'copy', 'delete'])
  })

  it('gelöschter Kommentar: leere Liste', () => {
    expect(buildCommentActions(input({ isOwn: true, canPin: true, canModerate: true, comment: { deletedAt: new Date(), pinnedAt: null } })))
      .toEqual([])
  })

  it('gelöschter Thread: kein Antworten und kein Anheften/Lösen, Rest bleibt', () => {
    expect(kinds(input({ canPin: true, canModerate: true, isOwn: true, threadDeleted: true }))).toEqual(['edit', 'copy', 'delete'])
    expect(kinds(input({ canPin: true, canModerate: true, threadDeleted: true, comment: { deletedAt: null, pinnedAt: new Date() } })))
      .toEqual(['copy', 'delete'])
  })

  it('ist schon einer angeheftet, trägt Anheften den Hinweis aufs Ersetzen', () => {
    const actions = buildCommentActions(input({ canPin: true, canModerate: true, hasPinned: true }))
    expect(actions[1]).toEqual({ kind: 'pin', hint: 'ersetzt den bisherigen' })
  })

  it('ohne angehefteten Kommentar: Anheften ohne Hinweis', () => {
    expect(buildCommentActions(input({ canPin: true, canModerate: true }))[1]).toEqual({ kind: 'pin' })
  })

  it('der angeheftete selbst bietet Lösen ohne Hinweis', () => {
    const actions = buildCommentActions(input({ canPin: true, canModerate: true, hasPinned: true, comment: { deletedAt: null, pinnedAt: new Date() } }))
    expect(actions[1]).toEqual({ kind: 'unpin' })
  })

  it('mit Reaktionen kommt „Reaktionen ansehen“ dazu, auch bei fremden Kommentaren und im gelöschten Thread', () => {
    expect(kinds(input({ hasReactions: true }))).toEqual(['reply', 'copy', 'reactions'])
    expect(kinds(input({ hasReactions: true, canPin: true, canModerate: true, isOwn: true })))
      .toEqual(['reply', 'pin', 'edit', 'copy', 'reactions', 'delete'])
    expect(kinds(input({ hasReactions: true, threadDeleted: true }))).toEqual(['copy', 'reactions'])
  })

  it('ein gelöschter Kommentar bietet auch mit Reaktionen nichts an', () => {
    expect(kinds(input({ hasReactions: true, comment: { deletedAt: new Date(), pinnedAt: null } }))).toEqual([])
  })

  it('separates pinning from deleting foreign comments', () => {
    expect(kinds(input({ canPin: true }))).toEqual(['reply', 'pin', 'copy'])
    expect(kinds(input({ canModerate: true }))).toEqual(['reply', 'copy', 'delete'])
  })
})
