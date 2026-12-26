import { describe, expect, it } from 'vitest'
import type { RoomSlug } from '~~/shared/types/threads'
import { emptyThreadFilter, filterThreads, parseThreadFilter, threadFilterQuery, toggleThreadRoom, type ThreadFilter } from '~~/shared/utils/threads/thread-filter'

const inRoom = (room: RoomSlug | null) => ({ ...emptyThreadFilter, room })

describe('toggleThreadRoom', () => {
  it('selects one room at a time', () => {
    expect(toggleThreadRoom(inRoom(null), 'training')).toEqual(inRoom('training'))
    expect(toggleThreadRoom(inRoom('training'), 'announcements')).toEqual(inRoom('announcements'))
  })

  it('clears the room on the second tap', () => {
    expect(toggleThreadRoom(inRoom('social'), 'social')).toEqual(inRoom(null))
  })
})

describe('filterThreads', () => {
  const post = (roomSlug: RoomSlug, title: string, body: string, author: string | null) =>
    ({ roomSlug, title, body, author: author ? { name: author } : null, event: null })
  const threads = [
    post('races', 'Wer fährt zum Parklauf?', 'Treffpunkt ist um **acht** am [Bahnhof](https://example.org/karte).', 'Robin T.'),
    { roomSlug: 'training' as const, title: null, body: null, author: null, event: { name: 'Bahntraining' } },
    post('announcements', 'Sommerfest', 'Am Samstag fällt das Training aus.', 'Kim M.'),
    post('training', 'Rollen und Dehnen', 'Jeden Dienstag.', null),
  ]
  const names = (filter: Partial<ThreadFilter>) =>
    filterThreads(threads, { ...emptyThreadFilter, ...filter }).map(t => t.event?.name ?? t.title)

  it('shows every room without a selection', () => {
    expect(names({})).toEqual(['Wer fährt zum Parklauf?', 'Bahntraining', 'Sommerfest', 'Rollen und Dehnen'])
  })

  it('shows a room together with the comments of its events, in unchanged order', () => {
    expect(names({ room: 'training' })).toEqual(['Bahntraining', 'Rollen und Dehnen'])
  })

  it('shows nothing for a room without entries', () => {
    expect(names({ room: 'social' })).toEqual([])
  })

  it.each([
    ['title', 'dehnen', ['Rollen und Dehnen']],
    ['text', 'dienstag', ['Rollen und Dehnen']],
    ['event name and text', 'TRAINING', ['Bahntraining', 'Sommerfest']],
    ['displayed name of the author', 'robin t.', ['Wer fährt zum Parklauf?']],
  ])('searches the %s, ignoring case', (_, search, expected) => {
    expect(names({ search })).toEqual(expected)
  })

  it('needs every word, in any order and any field', () => {
    expect(names({ search: 'samstag kim sommerfest' })).toEqual(['Sommerfest'])
    expect(names({ search: 'samstag robin' })).toEqual([])
  })

  it('searches the text as it is shown, not its Markdown', () => {
    expect(names({ search: 'bahnhof' })).toEqual(['Wer fährt zum Parklauf?'])
    expect(names({ search: 'example.org' })).toEqual([])
    expect(names({ search: '**' })).toEqual([])
  })

  it('ignores spaces around the words', () => {
    expect(names({ search: '  sommerfest  ' })).toEqual(['Sommerfest'])
    expect(names({ search: '  ' })).toHaveLength(4)
  })

  it('applies room and search together', () => {
    expect(names({ room: 'training', search: 'training' })).toEqual(['Bahntraining'])
  })
})

describe('thread filter in the address', () => {
  it.each([
    ['ankuendigungen', 'announcements'],
    ['wettkampf', 'races'],
    ['training', 'training'],
    ['social', 'social'],
    ['sonstiges', 'team'],
  ] as const)('maps raum=%s to the room and back', (raum, room) => {
    expect(parseThreadFilter({ raum })).toEqual(inRoom(room))
    expect(threadFilterQuery(inRoom(room))).toEqual({ raum })
  })

  it.each([['races', 'races'], ['team', 'team']] as const)('still opens links with the former name raum=%s', (raum, room) => {
    expect(parseThreadFilter({ raum })).toEqual(inRoom(room))
  })

  it.each([['kraftraum'], ['announcements'], ['Training'], [''], [null], [undefined]])('drops the unknown room %o', (raum) => {
    expect(parseThreadFilter({ raum })).toEqual(inRoom(null))
  })

  it('keeps room and search side by side', () => {
    const filter: ThreadFilter = { room: 'training', search: 'Halle Dienstag' }
    expect(threadFilterQuery(filter)).toEqual({ raum: 'training', suche: 'Halle Dienstag' })
    expect(parseThreadFilter({ raum: 'training', suche: 'Halle Dienstag' })).toEqual(filter)
  })

  it('leaves the address empty without a filter', () => {
    expect(threadFilterQuery(emptyThreadFilter)).toEqual({})
  })
})
