import { describe, expect, it } from 'vitest'
import { emailGreeting, eventTypeObject, eventTypeSubject } from '~~/shared/utils/notification/email-texts'

describe('email texts', () => {
  it('greets by first name, or without one', () => {
    expect(emailGreeting('Mara')).toBe('Hallo Mara,')
    expect(emailGreeting(undefined)).toBe('Hallo,')
  })

  it('puts the matching article before the event type', () => {
    expect(eventTypeObject('ladv')).toBe('den Wettkampf')
    expect(eventTypeObject('training')).toBe('das Training')
    expect(eventTypeObject('social')).toBe('das Event')
    expect(eventTypeSubject('ladv')).toBe('Der Wettkampf')
    expect(eventTypeSubject('training')).toBe('Das Training')
  })
})
