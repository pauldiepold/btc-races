import { describe, expect, it } from 'vitest'
import { changedFieldsText, emailGreeting, eventTypeObject, registeredCountText } from '~~/shared/utils/email-texts'

describe('email texts', () => {
  it('greets by first name, or without one', () => {
    expect(emailGreeting('Mara')).toBe('Hallo Mara,')
    expect(emailGreeting(undefined)).toBe('Hallo,')
  })

  it('puts the matching article before the event type', () => {
    expect(eventTypeObject('ladv', 'definite')).toBe('den Wettkampf')
    expect(eventTypeObject('ladv', 'indefinite')).toBe('einen Wettkampf')
    expect(eventTypeObject('training', 'definite')).toBe('das Training')
    expect(eventTypeObject('social', 'indefinite')).toBe('ein Event')
  })

  it('lists only the changed fields', () => {
    expect(changedFieldsText(['date'])).toBe('das Datum')
    expect(changedFieldsText(['startTime', 'location'])).toBe('die Uhrzeit und den Ort')
    expect(changedFieldsText(['date', 'startTime', 'location'])).toBe('das Datum, die Uhrzeit und den Ort')
  })

  it('counts registered people', () => {
    expect(registeredCountText(0)).toBe('Bisher ist niemand angemeldet.')
    expect(registeredCountText(1)).toBe('Bisher ist 1 Person angemeldet.')
    expect(registeredCountText(4)).toBe('Bisher sind 4 Personen angemeldet.')
  })
})
