import { describe, it, expect } from 'vitest'
import { editThreadPath, legacyEventCommentsPath, threadPath, isEventThread } from '~~/shared/utils/thread-reference'

describe('threadPath', () => {
  it('links event threads to the comments page of the event', () => {
    expect(threadPath({ id: 7, event: { id: 'abc123' } })).toBe('/abc123/kommentare')
  })

  it('links posts to their own detail page', () => {
    expect(threadPath({ id: 7, event: null })).toBe('/beitraege/7')
  })
})

describe('editThreadPath', () => {
  it('leads to the edit page of a Beitrag', () => {
    expect(editThreadPath(7)).toBe('/beitraege/7/bearbeiten')
  })
})

describe('legacyEventCommentsPath', () => {
  it('leads an old link with the comments anchor to the comments page', () => {
    expect(legacyEventCommentsPath({ pathname: '/abc123', hash: '#kommentare' })).toBe('/abc123/kommentare')
    expect(legacyEventCommentsPath({ pathname: '/abc123/', hash: '#kommentare' })).toBe('/abc123/kommentare')
  })

  it('leaves every other link alone', () => {
    expect(legacyEventCommentsPath({ pathname: '/abc123', hash: '' })).toBeNull()
    expect(legacyEventCommentsPath({ pathname: '/abc123', hash: '#details' })).toBeNull()
    expect(legacyEventCommentsPath({ pathname: '/abc123/kommentare', hash: '#kommentare' })).toBeNull()
    expect(legacyEventCommentsPath({ pathname: '/beitraege', hash: '#kommentare' })).toBeNull()
  })
})

describe('isEventThread', () => {
  it('is true only for threads with an event', () => {
    expect(isEventThread({ event: { id: 'abc123' } })).toBe(true)
    expect(isEventThread({ event: null })).toBe(false)
  })
})
