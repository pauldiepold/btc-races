import { describe, expect, it } from 'vitest'
import { threadRowOrigin, threadRowPreview, threadRowTime } from '~~/shared/utils/thread-list'

const ME = 1

describe('threadRowTime', () => {
  // Mittwoch, 6. Mai 2026, 00:30 in Berlin, in UTC noch der 5. Mai
  const now = new Date('2026-05-05T22:30:00Z')

  it.each([
    ['today: the time', '2026-05-05T22:05:00Z', '00:05'],
    ['yesterday, although less than an hour ago', '2026-05-05T21:59:00Z', 'Gestern'],
    ['yesterday, early in the morning', '2026-05-04T22:00:00Z', 'Gestern'],
    ['two days ago: the weekday', '2026-05-04T21:59:00Z', 'Mo'],
    ['six days ago: the weekday', '2026-04-30T10:00:00Z', 'Do'],
    ['seven days ago: the date', '2026-04-29T10:00:00Z', '29. Apr.'],
    ['another year: the date with year', '2025-01-12T10:00:00Z', '12. Jan. 2025'],
    ['New Year in Berlin, still the old year in UTC', '2025-12-31T23:30:00Z', '1. Jan.'],
  ])('shows for %s', (_, at, expected) => {
    expect(threadRowTime(at, now)).toBe(expected)
  })

  it('keeps yesterday and weekday across the turn of the year', () => {
    const newYear = new Date('2026-01-01T11:00:00Z')
    expect(threadRowTime('2025-12-31T11:00:00Z', newYear)).toBe('Gestern')
    expect(threadRowTime('2025-12-28T11:00:00Z', newYear)).toBe('So')
    expect(threadRowTime('2025-12-25T11:00:00Z', newYear)).toBe('25. Dez. 2025')
  })

  it('counts calendar days across the change to summer time', () => {
    expect(threadRowTime('2026-03-28T23:30:00Z', new Date('2026-03-29T22:30:00Z'))).toBe('Gestern')
  })

  it('shows the time for a comment newer than the last look at the clock', () => {
    expect(threadRowTime(new Date('2026-05-06T08:15:00Z'), now)).toBe('10:15')
  })
})

describe('threadRowPreview', () => {
  const latestComment = { userId: 2, authorFirstName: 'Robin', body: 'Dienstag passt mir gut.' }

  it('shows the newest comment with the first name of its author', () => {
    expect(threadRowPreview({ body: 'Text', latestComment }, ME)).toBe('Robin: Dienstag passt mir gut.')
  })

  it('introduces the member\'s own comment with „Du“', () => {
    expect(threadRowPreview({ body: 'Text', latestComment: { ...latestComment, userId: ME } }, ME)).toBe('Du: Dienstag passt mir gut.')
  })

  it('copes with authors who no longer exist', () => {
    const gone = { ...latestComment, userId: null, authorFirstName: null }
    expect(threadRowPreview({ body: null, latestComment: gone }, null)).toBe('Unbekannt: Dienstag passt mir gut.')
  })

  it('falls back to the beginning of the text', () => {
    expect(threadRowPreview({ body: 'Wir brauchen Leute.', latestComment: null }, ME)).toBe('Wir brauchen Leute.')
  })

  it('stays on one line, without Markdown characters', () => {
    expect(threadRowPreview({ body: '**Wichtig**\nBitte lesen:\n\n- eins\n- zwei', latestComment: null }, ME))
      .toBe('Wichtig Bitte lesen: eins zwei')
    expect(threadRowPreview({ body: null, latestComment: { ...latestComment, body: 'Ja,\n**gern**' } }, ME)).toBe('Robin: Ja, gern')
  })
})

describe('threadRowOrigin', () => {
  const now = new Date('2026-05-05T10:00:00Z')

  it('names the room of a post', () => {
    expect(threadRowOrigin({ roomSlug: 'races', event: null }, now)).toBe('Races')
  })

  it('calls a post in the announcements room by what it is', () => {
    expect(threadRowOrigin({ roomSlug: 'announcements', event: null }, now)).toBe('Ankündigung')
  })

  it.each([
    ['2026-05-05', 'Event am 5. Mai'],
    ['2026-09-16', 'Event am 16. September'],
    ['2025-06-06', 'Event am 6. Juni 2025'],
    [null, 'Event ohne Termin'],
  ])('names the date of an event: %s', (date, expected) => {
    expect(threadRowOrigin({ roomSlug: 'training', event: { date } }, now)).toBe(expected)
  })
})
