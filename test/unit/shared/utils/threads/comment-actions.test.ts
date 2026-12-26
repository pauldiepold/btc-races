import { describe, it, expect } from 'vitest'
import { buildCommentActions } from '~~/shared/utils/threads/comment-actions'

const ME = 1
const OTHER = 2

type Input = Parameters<typeof buildCommentActions>[0]
type Situation = {
  isOwn?: boolean
  isThreadAuthor?: boolean
  threadDeleted?: boolean
  roles?: Input['actor']['roles']
  comment?: { deletedAt: Date | null, pinnedAt: Date | null }
  hasPinned?: boolean
  hasReactions?: boolean
}

function input({ isOwn, isThreadAuthor, threadDeleted, roles = [], comment, hasPinned = false, hasReactions = false }: Situation = {}): Input {
  return {
    actor: { userId: ME, roles, isSuperuser: false },
    thread: { createdBy: isThreadAuthor ? ME : OTHER, deletedAt: threadDeleted ? new Date() : null },
    comment: { userId: isOwn ? ME : OTHER, deletedAt: null, pinnedAt: null, ...comment },
    hasPinned,
    hasReactions,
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

  it('Vorstand auf fremdem Kommentar: Anheften, Kopieren, Löschen (kein Bearbeiten)', () => {
    expect(kinds(input({ roles: ['board'] }))).toEqual(['reply', 'pin', 'copy', 'delete'])
  })

  it('Vorstand auf eigenem Kommentar: alles in fester Reihenfolge', () => {
    expect(kinds(input({ roles: ['board'], isOwn: true }))).toEqual(['reply', 'pin', 'edit', 'copy', 'delete'])
  })

  it('Thread-Autor (ohne Rolle) auf fremdem Kommentar: Anheften, Kopieren', () => {
    expect(kinds(input({ isThreadAuthor: true }))).toEqual(['reply', 'pin', 'copy'])
  })

  it('Thread-Autor mit eigenem Kommentar: Anheften, Bearbeiten, Kopieren, Löschen', () => {
    expect(kinds(input({ isThreadAuthor: true, isOwn: true }))).toEqual(['reply', 'pin', 'edit', 'copy', 'delete'])
  })

  it('angehefteter Kommentar bietet Lösen statt Anheften', () => {
    expect(kinds(input({ roles: ['board'], comment: { deletedAt: null, pinnedAt: new Date() } })))
      .toEqual(['reply', 'unpin', 'copy', 'delete'])
  })

  it('gelöschter Kommentar: leere Liste', () => {
    expect(buildCommentActions(input({ isOwn: true, roles: ['board'], comment: { deletedAt: new Date(), pinnedAt: null } })))
      .toEqual([])
  })

  it('ohne geladenen Thread: nur Kopieren und eigene löschen', () => {
    expect(kinds({ ...input({ isOwn: true }), thread: null })).toEqual(['copy', 'delete'])
  })

  it('gelöschter Thread: kein Antworten, Bearbeiten und Anheften/Lösen, Rest bleibt', () => {
    expect(kinds(input({ roles: ['board'], isOwn: true, threadDeleted: true }))).toEqual(['copy', 'delete'])
    expect(kinds(input({ roles: ['board'], threadDeleted: true, comment: { deletedAt: null, pinnedAt: new Date() } })))
      .toEqual(['copy', 'delete'])
  })

  it('ist schon einer angeheftet, trägt Anheften den Hinweis aufs Ersetzen', () => {
    const actions = buildCommentActions(input({ roles: ['board'], hasPinned: true }))
    expect(actions[1]).toEqual({ kind: 'pin', hint: 'ersetzt den bisherigen' })
  })

  it('ohne angehefteten Kommentar: Anheften ohne Hinweis', () => {
    expect(buildCommentActions(input({ roles: ['board'] }))[1]).toEqual({ kind: 'pin' })
  })

  it('der angeheftete selbst bietet Lösen ohne Hinweis', () => {
    const actions = buildCommentActions(input({ roles: ['board'], hasPinned: true, comment: { deletedAt: null, pinnedAt: new Date() } }))
    expect(actions[1]).toEqual({ kind: 'unpin' })
  })

  it('mit Reaktionen kommt „Reaktionen ansehen“ dazu, auch bei fremden Kommentaren und im gelöschten Thread', () => {
    expect(kinds(input({ hasReactions: true }))).toEqual(['reply', 'copy', 'reactions'])
    expect(kinds(input({ hasReactions: true, roles: ['board'], isOwn: true })))
      .toEqual(['reply', 'pin', 'edit', 'copy', 'reactions', 'delete'])
    expect(kinds(input({ hasReactions: true, threadDeleted: true }))).toEqual(['copy', 'reactions'])
  })

  it('ein gelöschter Kommentar bietet auch mit Reaktionen nichts an', () => {
    expect(kinds(input({ hasReactions: true, comment: { deletedAt: new Date(), pinnedAt: null } }))).toEqual([])
  })

  it('lets a coach pin, but not delete foreign comments', () => {
    expect(kinds(input({ roles: ['coach'] }))).toEqual(['reply', 'pin', 'copy'])
  })
})
