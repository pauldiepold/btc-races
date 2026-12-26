import { describe, it, expect } from 'vitest'
import type { Comment, Thread } from '~~/shared/types/threads'
import {
  canCreateInAnyRoom,
  canCreateThread,
  canDeleteComment,
  canDeleteThread,
  canEditComment,
  canEditThread,
  canPinComment,
  getRoom,
  type ThreadActor,
} from '~~/server/threads'

const AUTHOR_ID = 1
const OTHER_ID = 2

function selfActor(userId = AUTHOR_ID): ThreadActor {
  return { roles: [], isSuperuser: false, userId }
}

const coach: ThreadActor = { roles: ['coach'], isSuperuser: false, userId: 98 }

function boardActor(userId = 99): ThreadActor {
  return { roles: ['board'], isSuperuser: false, userId }
}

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
    expect(canCreateThread(boardActor(), getRoom('announcements')!)).toBe(true)
  })

  it('forbids a member from creating a thread in the Ankündigungen room', () => {
    expect(canCreateThread(selfActor(), getRoom('announcements')!)).toBe(false)
    expect(canCreateThread(coach, getRoom('announcements')!)).toBe(false)
  })

  it('lets a member create a thread in every open room', () => {
    for (const slug of ['training', 'team', 'races', 'social'] as const) {
      expect(canCreateThread(selfActor(), getRoom(slug)!)).toBe(true)
    }
  })

  it('lets the board create a thread in the open rooms', () => {
    expect(canCreateThread(boardActor(), getRoom('training')!)).toBe(true)
  })
})

describe('canCreateInAnyRoom', () => {
  it('is true for a member — the open rooms are available to everyone', () => {
    expect(canCreateInAnyRoom(selfActor())).toBe(true)
  })

  it('is true for the board', () => {
    expect(canCreateInAnyRoom(boardActor())).toBe(true)
  })
})

describe('canEditThread', () => {
  it('lets the author edit their own Beitrag', () => {
    expect(canEditThread(selfActor(AUTHOR_ID), thread())).toBe(true)
  })

  it('forbids the board from editing a foreign Beitrag', () => {
    expect(canEditThread(boardActor(), thread({ createdBy: AUTHOR_ID }))).toBe(false)
  })

  it('lets the whole board edit an Ankündigung', () => {
    expect(canEditThread(boardActor(), thread({ roomSlug: 'announcements', createdBy: AUTHOR_ID }))).toBe(true)
    expect(canEditThread(boardActor(), thread({ roomSlug: 'announcements', createdBy: null }))).toBe(true)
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
      canEditThread(boardActor(), thread({ roomSlug: 'announcements', deletedAt: new Date() })),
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
    expect(canDeleteThread(boardActor(), thread({ createdBy: AUTHOR_ID }))).toBe(true)
  })

  it('forbids a non-author outside the board from deleting', () => {
    expect(canDeleteThread(coach, thread({ createdBy: AUTHOR_ID }))).toBe(false)
    expect(canDeleteThread(selfActor(OTHER_ID), thread({ createdBy: AUTHOR_ID }))).toBe(false)
  })

  it('forbids deleting an already-deleted Beitrag', () => {
    expect(
      canDeleteThread(boardActor(), thread({ deletedAt: new Date() })),
    ).toBe(false)
  })

  it('forbids deleting an Event-Thread', () => {
    expect(canDeleteThread(boardActor(), thread({ eventId: 42 }))).toBe(false)
  })
})

describe('canEditComment', () => {
  it('lets the author edit their own comment', () => {
    expect(canEditComment(selfActor(AUTHOR_ID), comment())).toBe(true)
  })

  it('forbids the board from editing a foreign comment (it deletes but does not rewrite)', () => {
    expect(canEditComment(boardActor(), comment({ userId: AUTHOR_ID }))).toBe(false)
  })

  it('forbids a different member from editing the comment', () => {
    expect(canEditComment(selfActor(OTHER_ID), comment({ userId: AUTHOR_ID }))).toBe(false)
  })

  it('forbids editing a soft-deleted comment', () => {
    expect(
      canEditComment(selfActor(AUTHOR_ID), comment({ deletedAt: new Date() })),
    ).toBe(false)
  })
})

describe('canPinComment', () => {
  it('lets coaches and the board pin any comment in any thread', () => {
    expect(canPinComment(coach, thread(), comment({ userId: OTHER_ID }))).toBe(true)
    expect(canPinComment(boardActor(), thread(), comment({ userId: OTHER_ID }))).toBe(true)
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
      canPinComment(boardActor(), thread(), comment({ deletedAt: new Date() })),
    ).toBe(false)
  })
})

describe('canDeleteComment', () => {
  it('lets the author delete their own comment', () => {
    expect(canDeleteComment(selfActor(AUTHOR_ID), comment())).toBe(true)
  })

  it('lets the board delete a foreign comment', () => {
    expect(canDeleteComment(boardActor(), comment({ userId: AUTHOR_ID }))).toBe(true)
  })

  it('forbids a different member and coaches from deleting the comment', () => {
    expect(canDeleteComment(coach, comment({ userId: AUTHOR_ID }))).toBe(false)
    expect(canDeleteComment(selfActor(OTHER_ID), comment({ userId: AUTHOR_ID }))).toBe(false)
  })

  it('forbids deleting an already-deleted comment', () => {
    expect(
      canDeleteComment(boardActor(), comment({ deletedAt: new Date() })),
    ).toBe(false)
  })
})
