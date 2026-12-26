import { describe, it, expect } from 'vitest'
import { commentActionMenuItems } from '~~/shared/utils/threads/comment-actions'

describe('commentActionMenuItems', () => {
  it('reicht den Hinweis einer Aktion durch', () => {
    const [pin] = commentActionMenuItems([{ kind: 'pin', hint: 'ersetzt den bisherigen' }])
    expect(pin!.hint).toBe('ersetzt den bisherigen')
  })
})
