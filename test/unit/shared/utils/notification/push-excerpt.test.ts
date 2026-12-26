import { describe, expect, it } from 'vitest'
import { pushExcerpt } from '~~/shared/utils/notification/push-excerpt'

describe('pushExcerpt', () => {
  it('shows a short text without formatting, in one line', () => {
    expect(pushExcerpt('Ab **Montag**\n\nin der [Halle](https://halle.test)')).toBe('Ab Montag in der Halle')
  })

  it('cuts a long text and says so', () => {
    const excerpt = pushExcerpt('Wort '.repeat(50))
    expect(excerpt.length).toBeLessThanOrEqual(140)
    expect(excerpt).toMatch(/^Wort Wort .*…$/)
  })

  it('is empty without text', () => {
    expect(pushExcerpt('')).toBe('')
  })
})
