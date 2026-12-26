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
  it('lets any member reply and copy', () => {
    expect(kinds(input())).toEqual(['reply', 'copy'])
  })

  it('lets the author edit, copy and delete', () => {
    expect(kinds(input({ isOwn: true }))).toEqual(['reply', 'edit', 'copy', 'delete'])
  })

  it('lets the board pin, copy and delete a foreign comment, but not edit it', () => {
    expect(kinds(input({ roles: ['board'] }))).toEqual(['reply', 'pin', 'copy', 'delete'])
  })

  it('offers the board everything on an own comment, in a fixed order', () => {
    expect(kinds(input({ roles: ['board'], isOwn: true }))).toEqual(['reply', 'pin', 'edit', 'copy', 'delete'])
  })

  it('lets the thread author pin a foreign comment without any role', () => {
    expect(kinds(input({ isThreadAuthor: true }))).toEqual(['reply', 'pin', 'copy'])
  })

  it('lets the thread author pin, edit, copy and delete an own comment', () => {
    expect(kinds(input({ isThreadAuthor: true, isOwn: true }))).toEqual(['reply', 'pin', 'edit', 'copy', 'delete'])
  })

  it('offers unpin instead of pin on the pinned comment', () => {
    expect(kinds(input({ roles: ['board'], comment: { deletedAt: null, pinnedAt: new Date() } })))
      .toEqual(['reply', 'unpin', 'copy', 'delete'])
  })

  it('offers nothing on a deleted comment', () => {
    expect(buildCommentActions(input({ isOwn: true, roles: ['board'], comment: { deletedAt: new Date(), pinnedAt: null } })))
      .toEqual([])
  })

  it('offers only copy and deleting own comments until the thread is loaded', () => {
    expect(kinds({ ...input({ isOwn: true }), thread: null })).toEqual(['copy', 'delete'])
  })

  it('offers no reply, edit, pin or unpin in a deleted thread', () => {
    expect(kinds(input({ roles: ['board'], isOwn: true, threadDeleted: true }))).toEqual(['copy', 'delete'])
    expect(kinds(input({ roles: ['board'], threadDeleted: true, comment: { deletedAt: null, pinnedAt: new Date() } })))
      .toEqual(['copy', 'delete'])
  })

  it('hints that pinning replaces the pinned comment', () => {
    const actions = buildCommentActions(input({ roles: ['board'], hasPinned: true }))
    expect(actions[1]).toEqual({ kind: 'pin', hint: 'ersetzt den bisherigen' })
  })

  it('gives no hint when nothing is pinned yet', () => {
    expect(buildCommentActions(input({ roles: ['board'] }))[1]).toEqual({ kind: 'pin' })
  })

  it('gives no hint on unpin', () => {
    const actions = buildCommentActions(input({ roles: ['board'], hasPinned: true, comment: { deletedAt: null, pinnedAt: new Date() } }))
    expect(actions[1]).toEqual({ kind: 'unpin' })
  })

  it('offers to view reactions, also on foreign comments and in a deleted thread', () => {
    expect(kinds(input({ hasReactions: true }))).toEqual(['reply', 'copy', 'reactions'])
    expect(kinds(input({ hasReactions: true, roles: ['board'], isOwn: true })))
      .toEqual(['reply', 'pin', 'edit', 'copy', 'reactions', 'delete'])
    expect(kinds(input({ hasReactions: true, threadDeleted: true }))).toEqual(['copy', 'reactions'])
  })

  it('offers nothing on a deleted comment with reactions', () => {
    expect(kinds(input({ hasReactions: true, comment: { deletedAt: new Date(), pinnedAt: null } }))).toEqual([])
  })

  it('lets a coach pin, but not delete foreign comments', () => {
    expect(kinds(input({ roles: ['coach'] }))).toEqual(['reply', 'pin', 'copy'])
  })
})
