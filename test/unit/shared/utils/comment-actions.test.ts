import { describe, it, expect } from 'vitest'
import { buildCommentActions, MAX_PINNED_COMMENTS } from '~~/shared/utils/comment-actions'

type Input = Parameters<typeof buildCommentActions>[0]

function input(overrides: Partial<Input> = {}): Input {
  return {
    comment: { deletedAt: null, pinnedAt: null },
    isOwn: false,
    isAdmin: false,
    isThreadAuthor: false,
    threadDeleted: false,
    pinnedCount: 0,
    ...overrides,
  }
}

const kinds = (i: Input) => buildCommentActions(i).map(a => a.kind)

describe('buildCommentActions', () => {
  it('fremdes Mitglied: nur Kopieren', () => {
    expect(kinds(input())).toEqual(['copy'])
  })

  it('eigener Kommentar: Bearbeiten, Kopieren, Löschen', () => {
    expect(kinds(input({ isOwn: true }))).toEqual(['edit', 'copy', 'delete'])
  })

  it('Admin auf fremdem Kommentar: Anheften, Kopieren, Löschen (kein Bearbeiten)', () => {
    expect(kinds(input({ isAdmin: true }))).toEqual(['pin', 'copy', 'delete'])
  })

  it('Admin auf eigenem Kommentar: alles in fester Reihenfolge', () => {
    expect(kinds(input({ isAdmin: true, isOwn: true }))).toEqual(['pin', 'edit', 'copy', 'delete'])
  })

  it('Thread-Autor (kein Admin) auf fremdem Kommentar: Anheften, Kopieren', () => {
    expect(kinds(input({ isThreadAuthor: true }))).toEqual(['pin', 'copy'])
  })

  it('Thread-Autor mit eigenem Kommentar: Anheften, Bearbeiten, Kopieren, Löschen', () => {
    expect(kinds(input({ isThreadAuthor: true, isOwn: true }))).toEqual(['pin', 'edit', 'copy', 'delete'])
  })

  it('angehefteter Kommentar bietet Lösen statt Anheften', () => {
    expect(kinds(input({ isAdmin: true, comment: { deletedAt: null, pinnedAt: new Date() } })))
      .toEqual(['unpin', 'copy', 'delete'])
  })

  it('gelöschter Kommentar: leere Liste', () => {
    expect(buildCommentActions(input({ isOwn: true, isAdmin: true, comment: { deletedAt: new Date(), pinnedAt: null } })))
      .toEqual([])
  })

  it('gelöschter Thread: kein Anheften/Lösen, Rest bleibt', () => {
    expect(kinds(input({ isAdmin: true, isOwn: true, threadDeleted: true }))).toEqual(['edit', 'copy', 'delete'])
    expect(kinds(input({ isAdmin: true, threadDeleted: true, comment: { deletedAt: null, pinnedAt: new Date() } })))
      .toEqual(['copy', 'delete'])
  })

  it('Pin-Limit: Anheften deaktiviert mit Hinweis', () => {
    const actions = buildCommentActions(input({ isAdmin: true, pinnedCount: MAX_PINNED_COMMENTS }))
    expect(actions[0]).toEqual({ kind: 'pin', disabledHint: 'max. 3 angeheftet' })
    expect(actions[1]).toEqual({ kind: 'copy' })
  })

  it('knapp unter dem Limit: Anheften aktiv ohne Hinweis', () => {
    expect(buildCommentActions(input({ isAdmin: true, pinnedCount: 2 }))[0]).toEqual({ kind: 'pin' })
  })

  it('Lösen ist trotz Limit möglich', () => {
    const actions = buildCommentActions(input({ isAdmin: true, pinnedCount: 3, comment: { deletedAt: null, pinnedAt: new Date() } }))
    expect(actions[0]).toEqual({ kind: 'unpin' })
  })
})
