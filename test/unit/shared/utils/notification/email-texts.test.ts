import { describe, expect, it } from 'vitest'
import { changedFieldsText, emailGreeting, eventTypeObject, eventTypeSubject } from '~~/shared/utils/notification/email-texts'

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

  it('lists only the changed fields', () => {
    expect(changedFieldsText(['date'])).toBe('das Datum')
    expect(changedFieldsText(['startTime', 'location'])).toBe('die Uhrzeit und den Ort')
    expect(changedFieldsText(['date', 'startTime', 'location'])).toBe('das Datum, die Uhrzeit und den Ort')
  })
})
