import { describe, it, expect } from 'vitest'
import { resolveRecipients, type ResolveRecipientsInput } from '~~/server/threads/recipients'

function baseInput(overrides: Partial<ResolveRecipientsInput> = {}): ResolveRecipientsInput {
  return {
    threadAuthorId: null,
    commenterIds: [],
    eventParticipantIds: [],
    mandatoryRecipientIds: [],
    overrides: [],
    ...overrides,
  }
}

describe('resolveRecipients', () => {
  it('includes the thread author', () => {
    const result = resolveRecipients(baseInput({ threadAuthorId: 1 }))
    expect(result).toEqual([1])
  })

  it('includes previous commenters', () => {
    const result = resolveRecipients(baseInput({ commenterIds: [2, 3] }))
    expect(result.sort()).toEqual([2, 3])
  })

  it('includes event participants (for event threads)', () => {
    const result = resolveRecipients(baseInput({ eventParticipantIds: [4, 5] }))
    expect(result.sort()).toEqual([4, 5])
  })

  it('deduplicates users that appear in multiple buckets', () => {
    const result = resolveRecipients(baseInput({
      threadAuthorId: 1,
      commenterIds: [1, 2],
      eventParticipantIds: [2, 3],
    }))
    expect(result.sort()).toEqual([1, 2, 3])
  })

  it('subtracts muted users even if they would otherwise be recipients', () => {
    const result = resolveRecipients(baseInput({
      threadAuthorId: 1,
      commenterIds: [2, 3],
      overrides: [{ userId: 2, state: 'muted' }],
    }))
    expect(result.sort()).toEqual([1, 3])
  })

  it('adds following users that are not automatic recipients', () => {
    const result = resolveRecipients(baseInput({
      threadAuthorId: 1,
      overrides: [{ userId: 42, state: 'following' }],
    }))
    expect(result.sort()).toEqual([1, 42])
  })

  it('does not double-count a follower that is already an automatic recipient', () => {
    const result = resolveRecipients(baseInput({
      threadAuthorId: 1,
      commenterIds: [42],
      overrides: [{ userId: 42, state: 'following' }],
    }))
    expect(result.sort()).toEqual([1, 42])
  })

  it('lets mute beat follow when both states exist for the same user (defensive)', () => {
    const result = resolveRecipients(baseInput({
      commenterIds: [2],
      overrides: [
        { userId: 2, state: 'muted' },
        { userId: 2, state: 'following' },
      ],
    }))
    expect(result).toEqual([])
  })

  it('returns an empty list when nobody qualifies', () => {
    expect(resolveRecipients(baseInput())).toEqual([])
  })

  describe('mandatory recipients (Ankündigungen)', () => {
    it('includes all mandatory recipient ids', () => {
      const result = resolveRecipients(baseInput({
        mandatoryRecipientIds: [1, 2, 3],
      }))
      expect(result.sort()).toEqual([1, 2, 3])
    })

    it('ignores muted overrides for mandatory recipients', () => {
      const result = resolveRecipients(baseInput({
        mandatoryRecipientIds: [1, 2, 3],
        overrides: [{ userId: 2, state: 'muted' }],
      }))
      expect(result.sort()).toEqual([1, 2, 3])
    })

    it('still applies mute to non-mandatory automatic recipients', () => {
      // mandatory bucket protects ids 1-3 from mute; commenter 5 is not mandatory
      // and remains subject to mute.
      const result = resolveRecipients(baseInput({
        mandatoryRecipientIds: [1, 2, 3],
        commenterIds: [5],
        overrides: [
          { userId: 2, state: 'muted' },
          { userId: 5, state: 'muted' },
        ],
      }))
      expect(result.sort()).toEqual([1, 2, 3])
    })

    it('deduplicates mandatory ids that also appear in automatic buckets', () => {
      const result = resolveRecipients(baseInput({
        threadAuthorId: 1,
        commenterIds: [2],
        mandatoryRecipientIds: [1, 2, 3],
      }))
      expect(result.sort()).toEqual([1, 2, 3])
    })
  })
})
