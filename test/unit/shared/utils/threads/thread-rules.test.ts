import { describe, it, expect } from 'vitest'
import type { Comment, Thread } from '~~/shared/types/threads'
import {
  canCreateThread,
  canDeleteComment,
  canDeleteThread,
  canEditComment,
  canEditThread,
  canPinComment,
} from '~~/shared/utils/threads/thread-rules'
import { getRoom } from '~~/shared/utils/threads/rooms'
import { boardActor, coachActor, selfActor } from '../../../../helpers/thread-actors'

const AUTHOR_ID = 1
const OTHER_ID = 2

const coach = coachActor(98)

/** Ein Beitrag (Thread ohne Event-Bezug), default vom AUTHOR_ID angelegt. */
function thread(overrides: Partial<Thread> = {}): Thread {
  return {
    id: 1,
    roomSlug: 'training',
    title: 'Titel',
    body: 'Body',
    eventId: null,
    editedAt: null,
    lastActivityAt: new Date('2026-01-01'),
    deletedAt: null,
    createdBy: AUTHOR_ID,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  }
}

/** Ein Kommentar, default vom AUTHOR_ID verfasst. */
function comment(overrides: Partial<Comment> = {}): Comment {
  return {
    id: 1,
    threadId: 1,
    userId: AUTHOR_ID,
    body: 'Body',
    replyToId: null,
    editedAt: null,
    pinnedAt: null,
    pinnedBy: null,
    deletedAt: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  }
}

describe('canCreateThread', () => {
  it('lets the board create a thread in the Ankündigungen room', () => {
    expect(canCreateThread(boardActor(99), getRoom('announcements')!)).toBe(true)
  })

  it('forbids a member from creating a thread in the Ankündigungen room', () => {
    expect(canCreateThread(selfActor(AUTHOR_ID), getRoom('announcements')!)).toBe(false)
    expect(canCreateThread(coach, getRoom('announcements')!)).toBe(false)
  })

  it('lets a member create a thread in every open room', () => {
    for (const slug of ['training', 'team', 'races', 'social'] as const) {
      expect(canCreateThread(selfActor(AUTHOR_ID), getRoom(slug)!)).toBe(true)
    }
  })

  it('lets the board create a thread in the open rooms', () => {
    expect(canCreateThread(boardActor(99), getRoom('training')!)).toBe(true)
  })
})

describe('canEditThread', () => {
  it('lets the author edit their own Beitrag', () => {
    expect(canEditThread(selfActor(AUTHOR_ID), thread())).toBe(true)
  })

  it('forbids the board from editing a foreign Beitrag', () => {
    expect(canEditThread(boardActor(99), thread({ createdBy: AUTHOR_ID }))).toBe(false)
  })

  it('lets the whole board edit an Ankündigung', () => {
    expect(canEditThread(boardActor(99), thread({ roomSlug: 'announcements', createdBy: AUTHOR_ID }))).toBe(true)
    expect(canEditThread(boardActor(99), thread({ roomSlug: 'announcements', createdBy: null }))).toBe(true)
    expect(canEditThread(selfActor(OTHER_ID), thread({ roomSlug: 'announcements', createdBy: AUTHOR_ID }))).toBe(false)
  })

  it('forbids a non-author non-board member from editing', () => {
    expect(canEditThread(selfActor(OTHER_ID), thread({ createdBy: AUTHOR_ID }))).toBe(false)
  })

  it('forbids editing a soft-deleted Beitrag', () => {
    expect(
      canEditThread(selfActor(AUTHOR_ID), thread({ deletedAt: new Date() })),
    ).toBe(false)
    expect(
      canEditThread(boardActor(99), thread({ roomSlug: 'announcements', deletedAt: new Date() })),
    ).toBe(false)
  })

  it('forbids editing an Event-Thread (no editable title/body)', () => {
    expect(
      canEditThread(selfActor(AUTHOR_ID), thread({ eventId: 42 })),
    ).toBe(false)
  })
})

describe('canDeleteThread', () => {
  it('lets the author delete their own Beitrag', () => {
    expect(canDeleteThread(selfActor(AUTHOR_ID), thread())).toBe(true)
  })

  it('lets the board delete a foreign Beitrag', () => {
    expect(canDeleteThread(boardActor(99), thread({ createdBy: AUTHOR_ID }))).toBe(true)
  })

  it('forbids a non-author outside the board from deleting', () => {
    expect(canDeleteThread(coach, thread({ createdBy: AUTHOR_ID }))).toBe(false)
    expect(canDeleteThread(selfActor(OTHER_ID), thread({ createdBy: AUTHOR_ID }))).toBe(false)
  })

  it('forbids deleting an already-deleted Beitrag', () => {
    expect(
      canDeleteThread(boardActor(99), thread({ deletedAt: new Date() })),
    ).toBe(false)
  })

  it('forbids deleting an Event-Thread', () => {
    expect(canDeleteThread(boardActor(99), thread({ eventId: 42 }))).toBe(false)
  })
})

describe('canEditComment', () => {
  it('forbids editing in a deleted thread', () => {
    expect(canEditComment(selfActor(AUTHOR_ID), thread({ deletedAt: new Date() }), comment())).toBe(false)
  })

  it('lets the author edit their own comment', () => {
    expect(canEditComment(selfActor(AUTHOR_ID), thread(), comment())).toBe(true)
  })

  it('forbids the board from editing a foreign comment (it deletes but does not rewrite)', () => {
    expect(canEditComment(boardActor(99), thread(), comment({ userId: AUTHOR_ID }))).toBe(false)
  })

  it('forbids a different member from editing the comment', () => {
    expect(canEditComment(selfActor(OTHER_ID), thread(), comment({ userId: AUTHOR_ID }))).toBe(false)
  })

  it('forbids editing a soft-deleted comment', () => {
    expect(
      canEditComment(selfActor(AUTHOR_ID), thread(), comment({ deletedAt: new Date() })),
    ).toBe(false)
  })
})

describe('canPinComment', () => {
  it('forbids pinning in a deleted thread', () => {
    expect(canPinComment(boardActor(99), thread({ deletedAt: new Date() }), comment())).toBe(false)
  })

  it('lets coaches and the board pin any comment in any thread', () => {
    expect(canPinComment(coach, thread(), comment({ userId: OTHER_ID }))).toBe(true)
    expect(canPinComment(boardActor(99), thread(), comment({ userId: OTHER_ID }))).toBe(true)
  })

  it('lets the thread author pin a comment in their thread (covers Event-Threads too — thread.createdBy is the event author)', () => {
    expect(
      canPinComment(selfActor(AUTHOR_ID), thread({ createdBy: AUTHOR_ID }), comment({ userId: OTHER_ID })),
    ).toBe(true)
  })

  it('forbids a non-author non-board member from pinning', () => {
    expect(
      canPinComment(selfActor(OTHER_ID), thread({ createdBy: AUTHOR_ID }), comment()),
    ).toBe(false)
  })

  it('forbids pinning a soft-deleted comment', () => {
    expect(
      canPinComment(boardActor(99), thread(), comment({ deletedAt: new Date() })),
    ).toBe(false)
  })
})

describe('canDeleteComment', () => {
  it('lets the author delete their own comment', () => {
    expect(canDeleteComment(selfActor(AUTHOR_ID), comment())).toBe(true)
  })

  it('lets the board delete a foreign comment', () => {
    expect(canDeleteComment(boardActor(99), comment({ userId: AUTHOR_ID }))).toBe(true)
  })

  it('forbids a different member and coaches from deleting the comment', () => {
    expect(canDeleteComment(coach, comment({ userId: AUTHOR_ID }))).toBe(false)
    expect(canDeleteComment(selfActor(OTHER_ID), comment({ userId: AUTHOR_ID }))).toBe(false)
  })

  it('forbids deleting an already-deleted comment', () => {
    expect(
      canDeleteComment(boardActor(99), comment({ deletedAt: new Date() })),
    ).toBe(false)
  })
})
