import { describe, expect, it } from 'vitest'
import {
  emptyEventFilter,
  eventFilterQuery,
  filterEvents,
  noCompetitionFilters,
  parseEventFilter,
  setCompetitionFilters,
  toggleEventCategory,
  type EventFilter,
} from '~~/shared/utils/event-filter'

const filter = (values: Partial<EventFilter> = {}): EventFilter => ({ ...emptyEventFilter, ...values })

describe('toggleEventCategory', () => {
  it('selects one category at a time', () => {
    expect(toggleEventCategory(filter(), 'training')).toEqual(filter({ category: 'training' }))
    expect(toggleEventCategory(filter({ category: 'training' }), 'social')).toEqual(filter({ category: 'social' }))
  })

  it('clears the category on the second tap', () => {
    expect(toggleEventCategory(filter({ category: 'social' }), 'social')).toEqual(filter())
  })

  it.each(['training', 'social'] as const)('drops the competition filters when switching to %s', (category) => {
    const before = filter({ category: 'competition', raceType: 'track', priority: 'A', isWrc: true })
    expect(toggleEventCategory(before, category)).toEqual(filter({ category }))
  })

  it('drops the competition filters when „Wettkampf“ is cleared', () => {
    const before = filter({ category: 'competition', championshipType: 'dm', discipline: 'L800', ageClass: 'M35' })
    expect(toggleEventCategory(before, 'competition')).toEqual(filter())
  })

  it('keeps the search', () => {
    expect(toggleEventCategory(filter({ category: 'competition', raceType: 'road', search: 'park' }), 'training'))
      .toEqual(filter({ category: 'training', search: 'park' }))
  })
})

describe('setCompetitionFilters', () => {
  it.each([null, 'training', 'social'] as const)('selects „Wettkampf“ (before: %s)', (category) => {
    expect(setCompetitionFilters(filter({ category }), { raceType: 'track' }))
      .toEqual(filter({ category: 'competition', raceType: 'track' }))
  })

  it('keeps the other filters and the search', () => {
    expect(setCompetitionFilters(filter({ category: 'competition', raceType: 'track', search: 'park' }), { priority: 'A' }))
      .toEqual(filter({ category: 'competition', raceType: 'track', priority: 'A', search: 'park' }))
  })

  it('leaves „Wettkampf“ selected when the last filter is removed', () => {
    expect(setCompetitionFilters(filter({ category: 'competition', isWrc: true }), { isWrc: false }))
      .toEqual(filter({ category: 'competition' }))
  })

  it.each([null, 'training', 'competition'] as const)('does not touch the category when there is nothing to reset (%s)', (category) => {
    expect(setCompetitionFilters(filter({ category, search: 'park' }), noCompetitionFilters))
      .toEqual(filter({ category, search: 'park' }))
  })
})

describe('eventFilterQuery', () => {
  it('leaves the address clean without a filter', () => {
    expect(eventFilterQuery(filter())).toEqual({})
  })

  it('names every filter in the address', () => {
    expect(eventFilterQuery(filter({
      category: 'competition', raceType: 'road', championshipType: 'ndm', priority: 'B',
      discipline: 'S10K', ageClass: 'W35', isWrc: true, search: 'Park & See',
    }))).toEqual({
      art: 'wettkampf', strecke: 'strasse', meisterschaft: 'ndm', prioritaet: 'B',
      disziplin: 'S10K', altersklasse: 'W35', wrc: '1', suche: 'Park & See',
    })
  })
})

describe('parseEventFilter', () => {
  it('has no filter without parameters', () => {
    expect(parseEventFilter({})).toEqual(filter())
  })

  it.each([
    ['nothing', filter()],
    ['a category', filter({ category: 'training' })],
    ['a search', filter({ search: ' Läufe im Park ' })],
    ['category and search', filter({ category: 'social', search: 'fest' })],
    ['everything', filter({
      category: 'competition', raceType: 'track', championshipType: 'bbm', priority: 'C',
      discipline: 'L800', ageClass: 'MJU20', isWrc: true, search: 'meeting',
    })],
  ])('restores what was written to the address: %s', (_, original) => {
    expect(parseEventFilter(eventFilterQuery(original))).toEqual(original)
  })

  it.each([
    { art: 'kegeln' },
    { art: 'constructor' },
    { strecke: 'mond' },
    { meisterschaft: 'none' },
    { prioritaet: 'D' },
    { disziplin: 'L801' },
    { disziplin: 'toString' },
    { altersklasse: 'M36' },
    { wrc: '0' },
    { art: '', strecke: null, suche: null },
    { utm_source: 'mail' },
  ])('ignores unknown values: %o', (query) => {
    expect(parseEventFilter(query)).toEqual(filter())
  })

  it('keeps the known values next to unknown ones', () => {
    expect(parseEventFilter({ art: 'wettkampf', strecke: 'mond', prioritaet: 'A' }))
      .toEqual(filter({ category: 'competition', priority: 'A' }))
  })

  it('takes the first of repeated values', () => {
    expect(parseEventFilter({ art: ['social', 'training'], suche: ['a', 'b'] }))
      .toEqual(filter({ category: 'social', search: 'a' }))
  })

  it.each(['training', 'social'] as const)('lets %s win over competition filters', (art) => {
    expect(parseEventFilter({ art, strecke: 'bahn', wrc: '1', suche: 'park' }))
      .toEqual(filter({ category: art, search: 'park' }))
  })

  it('assumes „Wettkampf“ for competition filters without a category', () => {
    expect(parseEventFilter({ strecke: 'trail' })).toEqual(filter({ category: 'competition', raceType: 'trail' }))
    expect(parseEventFilter({ art: 'kegeln', wrc: '1' })).toEqual(filter({ category: 'competition', isWrc: true }))
  })
})

describe('event filter in the address of guests', () => {
  const guest = { guest: true }

  it.each(['wettkampf', 'training', 'social'])('ignores the category %s', (art) => {
    expect(parseEventFilter({ art, suche: 'park' }, guest)).toEqual(filter({ search: 'park' }))
  })

  it('keeps competition filters, whatever the category says', () => {
    expect(parseEventFilter({ art: 'training', strecke: 'bahn' }, guest))
      .toEqual(filter({ category: 'competition', raceType: 'track' }))
  })

  it('does not write a category', () => {
    expect(eventFilterQuery(filter({ category: 'competition', raceType: 'track' }), guest)).toEqual({ strecke: 'bahn' })
    expect(eventFilterQuery(filter({ category: 'competition' }), guest)).toEqual({})
  })
})

describe('filterEvents', () => {
  const events = (['ladv', 'training', 'social', 'competition', 'ladv_external'] as const).map(type => ({ type }))
  const types = (values: Partial<EventFilter>) => filterEvents(events, filter(values)).map(e => e.type)

  it('shows everything without a filter', () => {
    expect(types({})).toEqual(['ladv', 'training', 'social', 'competition', 'ladv_external'])
  })

  it('shows only events of the category, in the given order', () => {
    expect(types({ category: 'competition' })).toEqual(['ladv', 'competition', 'ladv_external'])
    expect(types({ category: 'training' })).toEqual(['training'])
    expect(types({ category: 'social' })).toEqual(['social'])
  })
})
