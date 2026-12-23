import { describe, expect, it } from 'vitest'
import type { RoomSlug } from '~~/shared/types/threads'
import { emptyThreadFilter, filterThreads, parseThreadFilter, threadFilterQuery, toggleThreadRoom } from '~~/shared/utils/thread-filter'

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
  const threads: { roomSlug: RoomSlug, title: string | null, event: { name: string } | null }[] = [
    { roomSlug: 'races', title: 'Wer fährt zum Parklauf?', event: null },
    { roomSlug: 'training', title: null, event: { name: 'Bahntraining' } },
    { roomSlug: 'announcements', title: 'Sommerfest', event: null },
    { roomSlug: 'training', title: 'Rollen und Dehnen', event: null },
  ]
  const names = (room: RoomSlug | null) => filterThreads(threads, inRoom(room)).map(t => t.event?.name ?? t.title)

  it('shows every room without a selection', () => {
    expect(names(null)).toEqual(['Wer fährt zum Parklauf?', 'Bahntraining', 'Sommerfest', 'Rollen und Dehnen'])
  })

  it('shows a room together with the comments of its events, in unchanged order', () => {
    expect(names('training')).toEqual(['Bahntraining', 'Rollen und Dehnen'])
  })

  it('shows nothing for a room without entries', () => {
    expect(names('social')).toEqual([])
  })
})

describe('thread filter in the address', () => {
  it.each([
    ['ankuendigungen', 'announcements'],
    ['training', 'training'],
    ['team', 'team'],
    ['races', 'races'],
    ['social', 'social'],
  ] as const)('maps raum=%s to the room and back', (raum, room) => {
    expect(parseThreadFilter({ raum })).toEqual(inRoom(room))
    expect(threadFilterQuery(inRoom(room))).toEqual({ raum })
  })

  it.each([['kraftraum'], ['announcements'], ['Training'], [''], [null], [undefined]])('drops the unknown room %o', (raum) => {
    expect(parseThreadFilter({ raum })).toEqual(inRoom(null))
  })

  it('leaves the address empty without a filter', () => {
    expect(threadFilterQuery(emptyThreadFilter)).toEqual({})
  })
})
