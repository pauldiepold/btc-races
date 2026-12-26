import { describe, it, expect } from 'vitest'
import { editThreadPath, legacyEventCommentsPath, NEWEST_COMMENT_HASH, postPath, postStart, threadPath } from '~~/shared/utils/threads/thread-reference'

describe('threadPath', () => {
  it('links event threads to the comments page of the event', () => {
    expect(threadPath({ id: 7, event: { id: 'abc123' } })).toBe('/abc123/kommentare')
  })

  it('links posts to their own detail page', () => {
    expect(threadPath({ id: 7, event: null })).toBe('/beitraege/7')
  })
})

describe('postPath', () => {
  it('leads to a Beitrag by its id', () => {
    expect(postPath(7)).toBe('/beitraege/7')
    expect(postPath('7')).toBe('/beitraege/7')
  })
})

describe('postStart', () => {
  const opened = { hash: '', returning: false, saved: false }

  it('opens a Beitrag at the beginning', () => {
    expect(postStart(opened)).toBe('beginning')
  })

  it('opens at the newest comment when a notification leads there', () => {
    expect(postStart({ ...opened, hash: NEWEST_COMMENT_HASH })).toBe('end')
  })

  it('returns to where the member left off, even if a notification led there first', () => {
    expect(postStart({ ...opened, returning: true })).toBe('previous')
    expect(postStart({ hash: NEWEST_COMMENT_HASH, returning: true, saved: false })).toBe('previous')
  })

  it('shows the new text after saving, wherever the member was before', () => {
    expect(postStart({ hash: NEWEST_COMMENT_HASH, returning: true, saved: true })).toBe('beginning')
    expect(postStart({ hash: '', returning: true, saved: true })).toBe('beginning')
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
