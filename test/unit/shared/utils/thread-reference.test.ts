import { describe, it, expect } from 'vitest'
import { threadPath, isEventThread } from '~~/shared/utils/thread-reference'

describe('threadPath', () => {
  it('links event threads to the event page, anchored at the comments', () => {
    expect(threadPath({ id: 7, event: { id: 'abc123' } })).toBe('/abc123#kommentare')
  })

  it('links posts to their own detail page', () => {
    expect(threadPath({ id: 7, event: null })).toBe('/beitraege/7')
  })
})

describe('isEventThread', () => {
  it('is true only for threads with an event', () => {
    expect(isEventThread({ event: { id: 'abc123' } })).toBe(true)
    expect(isEventThread({ event: null })).toBe(false)
  })
})
