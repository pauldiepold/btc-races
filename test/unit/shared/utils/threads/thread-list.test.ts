import { describe, expect, it } from 'vitest'
import { threadRowLabel, threadRowOrigin, threadRowPreview, threadRowTime } from '~~/shared/utils/threads/thread-list'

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
  const post = { title: 'Titel', author: { name: 'Kim M.' }, event: null }
  const latestComment = { userId: 2, authorFirstName: 'Robin', body: 'Dienstag passt mir gut.' }

  it('shows the newest comment with the first name of its author', () => {
    expect(threadRowPreview({ ...post, body: 'Text', latestComment }, ME, '')).toBe('Robin: Dienstag passt mir gut.')
  })

  it('introduces the member\'s own comment with „Du“', () => {
    expect(threadRowPreview({ ...post, body: 'Text', latestComment: { ...latestComment, userId: ME } }, ME, '')).toBe('Du: Dienstag passt mir gut.')
  })

  it('copes with authors who no longer exist', () => {
    const gone = { ...latestComment, userId: null, authorFirstName: null }
    expect(threadRowPreview({ ...post, body: null, latestComment: gone }, null, '')).toBe('Unbekannt: Dienstag passt mir gut.')
  })

  it('falls back to the beginning of the text', () => {
    expect(threadRowPreview({ ...post, body: 'Wir brauchen Leute.', latestComment: null }, ME, '')).toBe('Wir brauchen Leute.')
  })

  it('stays on one line, without Markdown characters', () => {
    expect(threadRowPreview({ ...post, body: '**Wichtig**\nBitte lesen:\n\n- eins\n- zwei', latestComment: null }, ME, ''))
      .toBe('Wichtig Bitte lesen: eins zwei')
    expect(threadRowPreview({ ...post, body: null, latestComment: { ...latestComment, body: 'Ja,\n**gern**' } }, ME, '')).toBe('Robin: Ja, gern')
  })
})

describe('threadRowPreview while searching', () => {
  const thread = {
    title: 'Hallenzeiten',
    body: 'In den **Ferien** fällt das [Training](https://example.org) in der Halle aus.\n\nWir gehen raus.',
    author: { name: 'Kim M.' },
    event: null,
    latestComment: { userId: 2, authorFirstName: 'Robin', body: 'Schade.' },
  }
  const preview = (search: string, changes: Partial<typeof thread> = {}) => threadRowPreview({ ...thread, ...changes }, ME, search)

  it('shows where the word stands in the text, without Markdown characters', () => {
    expect(preview('training')).toBe('… fällt das Training in der Halle aus. Wir gehen raus.')
  })

  it('begins at the start of the text without an ellipsis when the word stands there', () => {
    expect(preview('ferien')).toBe('In den Ferien fällt das Training in der Halle aus. Wir gehen raus.')
  })

  it.each(['hallenzeiten', 'kim', 'kim hallenzeiten', '', '  '])('keeps the newest comment when the text is not needed: „%s“', (search) => {
    expect(preview(search)).toBe('Robin: Schade.')
  })

  it('keeps the newest comment when the word is in title and text', () => {
    expect(preview('training', { title: 'Training in den Ferien' })).toBe('Robin: Schade.')
  })

  it('shows the word that only the text has', () => {
    expect(preview('hallenzeiten raus')).toBe('… Wir gehen raus.')
  })

  it('shows the first place when several words are only in the text', () => {
    expect(preview('raus training')).toBe('… fällt das Training in der Halle aus. Wir gehen raus.')
  })

  it('keeps the place in view inside a very long word', () => {
    expect(preview('karte', { body: 'Siehe https://example.org/berlin/2026/treffpunkt-karte' })).toBe('…26/treffpunkt-karte')
  })
})

describe('threadRowOrigin', () => {
  const now = new Date('2026-05-05T10:00:00Z')

  it('names the room of a post', () => {
    expect(threadRowOrigin({ roomSlug: 'races', event: null }, now)).toBe('Wettkampf')
  })

  it('calls a post in the announcements room by what it is', () => {
    expect(threadRowOrigin({ roomSlug: 'announcements', event: null }, now)).toBe('Ankündigung')
  })

  it.each([
    ['2026-05-05', 'Training am 5. Mai'],
    ['2026-09-16', 'Training am 16. September'],
    ['2025-06-06', 'Training am 6. Juni 2025'],
    [null, 'Training ohne Termin'],
  ])('names the date of an event: %s', (date, expected) => {
    expect(threadRowOrigin({ roomSlug: 'training', event: { type: 'training', date, endDate: null } }, now)).toBe(expected)
  })

  it.each([
    ['2026-05-01', '2026-05-05', 'Social-Event, 1.–5. Mai'],
    ['2025-05-01', '2025-05-05', 'Social-Event, 1.–5. Mai 2025'],
    ['2026-12-30', '2027-01-02', 'Social-Event, 30. Dez. 2026 – 2. Jan. 2027'],
    ['2025-12-30', '2026-01-02', 'Social-Event, 30. Dez. 2025 – 2. Jan. 2026'],
  ])('names the period of a multi-day event: %s to %s', (date, endDate, expected) => {
    expect(threadRowOrigin({ roomSlug: 'races', event: { type: 'social', date, endDate } }, now)).toBe(expected)
  })

  it.each([
    ['ladv', 'Wettkampf am 5. Mai'],
    ['ladv_external', 'Wettkampf am 5. Mai'],
    ['competition', 'Wettkampf am 5. Mai'],
    ['social', 'Social-Event am 5. Mai'],
  ] as const)('names the kind of an event: %s', (type, expected) => {
    expect(threadRowOrigin({ roomSlug: 'races', event: { type, date: '2026-05-05', endDate: null } }, now)).toBe(expected)
  })
})

describe('threadRowLabel', () => {
  it('names room and announcement like the full origin', () => {
    expect(threadRowLabel({ roomSlug: 'races', event: null })).toBe('Wettkampf')
    expect(threadRowLabel({ roomSlug: 'announcements', event: null })).toBe('Ankündigung')
  })

  it.each([
    ['ladv', 'Wettkampf'],
    ['training', 'Training'],
    ['social', 'Social-Event'],
  ] as const)('leaves out the date of an event: %s', (type, expected) => {
    expect(threadRowLabel({ roomSlug: 'races', event: { type, date: '2026-05-05' } })).toBe(expected)
  })

  it('says when an event has no date', () => {
    expect(threadRowLabel({ roomSlug: 'training', event: { type: 'training', date: null } })).toBe('Training ohne Termin')
  })
})
