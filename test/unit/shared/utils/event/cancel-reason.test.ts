import { describe, expect, it } from 'vitest'
import { cancelReasonAction } from '~~/shared/utils/event/cancel-reason'

describe('cancelReasonAction', () => {
  it('offers to add a missing reason and to edit an existing one', () => {
    expect(cancelReasonAction(null)).toBe('Absage-Grund ergänzen')
    expect(cancelReasonAction('Regen')).toBe('Absage-Grund bearbeiten')
  })
})
