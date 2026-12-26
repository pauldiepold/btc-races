import { describe, expect, it } from 'vitest'
import { calendarLink, calendarTokenFromFile, hasAppleCalendar, webcalLink } from '~~/shared/utils/calendar/calendar-link'

describe('calendarLink', () => {
  it('leads to a calendar file, from which the token can be read again', () => {
    const link = calendarLink('https://app.example', 'aB-_9')

    expect(link).toBe('https://app.example/kalender/aB-_9.ics')
    expect(calendarTokenFromFile(link.split('/').at(-1)!)).toBe('aB-_9')
  })

  it.each(['aB-_9', '.ics', '', 'aB-_9.html'])('finds no token in "%s"', (file) => {
    expect(calendarTokenFromFile(file)).toBeNull()
  })
})

describe('webcalLink', () => {
  it.each(['https', 'http'])('makes the device open an %s link in its calendar', (scheme) => {
    expect(webcalLink(`${scheme}://app.example/kalender/x.ics`)).toBe('webcal://app.example/kalender/x.ics')
  })
})

describe('hasAppleCalendar', () => {
  it.each([
    ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15', true],
    ['iPad and Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', true],
    ['Android', 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36', false],
    ['Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', false],
    ['an unknown device', '', false],
  ])('recognises %s', (_, userAgent, expected) => {
    expect(hasAppleCalendar(userAgent)).toBe(expected)
  })
})
