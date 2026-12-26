import { describe, expect, it } from 'vitest'
import { changedFieldsText, eventChangeLines, eventChangesSubject, eventChangesTitle, type EventChange } from '~~/shared/utils/notification/event-changes'

const time: EventChange = { field: 'startTime', before: '18:00', after: '18:30' }
const date: EventChange = { field: 'date', before: 'Sa, 16. Mai 2026', after: 'So, 17. Mai 2026' }
const place: EventChange = { field: 'location', before: 'Stadion', after: 'Halle' }

describe('what changed about an event', () => {
  it.each<[string, EventChange[], string, string, string[]]>([
    ['the time', [time], 'Neue Uhrzeit', 'Neue Uhrzeit 18:30', ['Neue Uhrzeit: 18:30 statt 18:00']],
    ['the date', [date], 'Neues Datum', 'Neues Datum So, 17. Mai 2026', ['Neues Datum: So, 17. Mai 2026 statt Sa, 16. Mai 2026']],
    ['the place', [place], 'Neuer Ort', 'Neuer Ort Halle', ['Neuer Ort: Halle statt Stadion']],
    ['two things', [date, place], 'Neues Datum und neuer Ort', 'Neues Datum und neuer Ort', ['Neues Datum: So, 17. Mai 2026 statt Sa, 16. Mai 2026', 'Neuer Ort: Halle statt Stadion']],
    [
      'everything', [date, time, place], 'Neues Datum, neue Uhrzeit und neuer Ort', 'Neues Datum, neue Uhrzeit und neuer Ort',
      ['Neues Datum: So, 17. Mai 2026 statt Sa, 16. Mai 2026', 'Neue Uhrzeit: 18:30 statt 18:00', 'Neuer Ort: Halle statt Stadion'],
    ],
    ['a first time', [{ ...time, before: null }], 'Neue Uhrzeit', 'Neue Uhrzeit 18:30', ['Neue Uhrzeit: 18:30']],
    ['no time any more', [{ ...time, after: null }], 'Uhrzeit entfällt', 'Uhrzeit entfällt', ['Uhrzeit entfällt (bisher 18:00)']],
    [
      'several days, so no time any more', [{ ...date, after: '16.–18. Mai 2026' }, { ...time, after: null }], 'Neues Datum', 'Neues Datum 16.–18. Mai 2026',
      ['Neues Datum: 16.–18. Mai 2026 statt Sa, 16. Mai 2026', 'Uhrzeit entfällt (bisher 18:00)'],
    ],
  ])('%s', (_, changes, title, subject, lines) => {
    expect(eventChangesTitle(changes)).toBe(title)
    expect(eventChangesSubject(changes)).toBe(subject)
    expect(eventChangeLines(changes)).toEqual(lines)
  })

  it('shortens times with seconds and formats the calendar dates of old jobs', () => {
    expect(eventChangeLines([
      { field: 'startTime', before: '18:00:00', after: '18:30:00' },
      { field: 'date', before: '2026-05-16', after: '2026-05-17' },
    ])).toEqual(['Neue Uhrzeit: 18:30 statt 18:00', 'Neues Datum: So, 17. Mai 2026 statt Sa, 16. Mai 2026'])
  })

  it('keeps dates as older jobs stored them', () => {
    expect(eventChangeLines([{ ...date, before: '16.05.2026', after: '17.05.2026' }])).toEqual(['Neues Datum: 17.05.2026 statt 16.05.2026'])
  })

  it('lists only the changed fields in a sentence', () => {
    expect(changedFieldsText([date])).toBe('das Datum')
    expect(changedFieldsText([time, place])).toBe('die Uhrzeit und den Ort')
    expect(changedFieldsText([date, time, place])).toBe('das Datum, die Uhrzeit und den Ort')
  })

  it('has no title without changes', () => {
    expect(eventChangesTitle([])).toBeNull()
    expect(eventChangesSubject([])).toBeNull()
  })
})
