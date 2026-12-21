import { describe, expect, it } from 'vitest'
import { withEventCommentsAnchor } from '~~/shared/utils/thread-anchors'

describe('withEventCommentsAnchor', () => {
  it('hängt den Kommentar-Anker an', () => {
    expect(withEventCommentsAnchor('/wrnk')).toBe('/wrnk#kommentare')
  })

  it('ersetzt einen vorhandenen Anker statt ihn zu verdoppeln', () => {
    expect(withEventCommentsAnchor('/wrnk#anderer')).toBe('/wrnk#kommentare')
  })

  it('behält die Query', () => {
    expect(withEventCommentsAnchor('/wrnk?a=1')).toBe('/wrnk?a=1#kommentare')
  })
})
