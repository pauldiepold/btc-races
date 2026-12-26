import { describe, expect, it } from 'vitest'
import {
  activeCompetitionFilters,
  availableCompetitionFilters,
  categoryFilterQuery,
  emptyEventFilter,
  eventFilterQuery,
  filterEvents,
  noCompetitionFilters,
  parseCategoryFilter,
  parseEventFilter,
  setCompetitionFilters,
  toggleCategory,
  toggleEventCategory,
  type EventFilter,
  type FilterableEvent,
} from '~~/shared/utils/event/event-filter'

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

describe('toggleCategory', () => {
  it('selects one category at a time and clears it on the second tap', () => {
    expect(toggleCategory({ category: null }, 'training')).toEqual({ category: 'training' })
    expect(toggleCategory({ category: 'training' }, 'social')).toEqual({ category: 'social' })
    expect(toggleCategory({ category: 'social' }, 'social')).toEqual({ category: null })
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

describe('activeCompetitionFilters', () => {
  it('does not count category and search', () => {
    expect(activeCompetitionFilters(filter({ category: 'competition', search: 'park' }))).toEqual([])
  })

  it('names the filters that are set, in the order of the sheet', () => {
    expect(activeCompetitionFilters(filter({ category: 'competition', isWrc: true, discipline: 'L800', raceType: 'track' })))
      .toEqual(['raceType', 'discipline', 'isWrc'])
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
      art: 'wettkampf', untergrund: 'strasse', meisterschaft: 'ndm', prioritaet: 'B',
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
    { untergrund: 'mond' },
    { meisterschaft: 'none' },
    { prioritaet: 'D' },
    { disziplin: 'L801' },
    { disziplin: 'toString' },
    { altersklasse: 'M36' },
    { wrc: '0' },
    { art: '', untergrund: null, suche: null },
    { utm_source: 'mail' },
  ])('ignores unknown values: %o', (query) => {
    expect(parseEventFilter(query)).toEqual(filter())
  })

  it('keeps the known values next to unknown ones', () => {
    expect(parseEventFilter({ art: 'wettkampf', untergrund: 'mond', prioritaet: 'A' }))
      .toEqual(filter({ category: 'competition', priority: 'A' }))
  })

  it('still reads the former name „strecke“ in old links', () => {
    expect(parseEventFilter({ strecke: 'bahn' })).toEqual(filter({ category: 'competition', raceType: 'track' }))
    expect(parseEventFilter({ strecke: 'bahn', untergrund: 'trail' }).raceType).toBe('trail')
  })

  it('takes the first of repeated values', () => {
    expect(parseEventFilter({ art: ['social', 'training'], suche: ['a', 'b'] }))
      .toEqual(filter({ category: 'social', search: 'a' }))
  })

  it.each(['training', 'social'] as const)('lets %s win over competition filters', (art) => {
    expect(parseEventFilter({ art, untergrund: 'bahn', wrc: '1', suche: 'park' }))
      .toEqual(filter({ category: art, search: 'park' }))
  })

  it('assumes „Wettkampf“ for competition filters without a category', () => {
    expect(parseEventFilter({ untergrund: 'trail' })).toEqual(filter({ category: 'competition', raceType: 'trail' }))
    expect(parseEventFilter({ art: 'kegeln', wrc: '1' })).toEqual(filter({ category: 'competition', isWrc: true }))
  })
})

describe('event filter in the address of guests', () => {
  const guest = { guest: true }

  it.each(['wettkampf', 'training', 'social'])('ignores the category %s', (art) => {
    expect(parseEventFilter({ art, suche: 'park' }, guest)).toEqual(filter({ search: 'park' }))
  })

  it('keeps competition filters, whatever the category says', () => {
    expect(parseEventFilter({ art: 'training', untergrund: 'bahn' }, guest))
      .toEqual(filter({ category: 'competition', raceType: 'track' }))
  })

  it('does not write a category', () => {
    expect(eventFilterQuery(filter({ category: 'competition', raceType: 'track' }), guest)).toEqual({ untergrund: 'bahn' })
    expect(eventFilterQuery(filter({ category: 'competition' }), guest)).toEqual({})
  })
})

describe('category filter in the address, without other filters', () => {
  it.each([
    ['competition', { art: 'wettkampf' }],
    ['training', { art: 'training' }],
    ['social', { art: 'social' }],
    [null, {}],
  ] as const)('writes and reads %s like the event list', (category, query) => {
    expect(categoryFilterQuery({ category })).toEqual(query)
    expect(parseCategoryFilter(query)).toEqual({ category })
  })

  it('drops search, competition filters and unknown categories', () => {
    expect(parseCategoryFilter({ art: 'training', suche: 'park', untergrund: 'bahn' })).toEqual({ category: 'training' })
    expect(parseCategoryFilter({ untergrund: 'bahn' })).toEqual({ category: null })
    expect(parseCategoryFilter({ art: 'kegeln' })).toEqual({ category: null })
  })
})

const event = (values: Partial<FilterableEvent> = {}): FilterableEvent => ({
  type: 'ladv', raceType: null, championshipType: null, priority: null, isWrc: 0, disciplines: [], ageClasses: [],
  name: 'Event', location: null, description: null, ...values,
})

describe('filterEvents', () => {
  const events = (['ladv', 'training', 'social', 'competition', 'ladv_external'] as const).map(type => event({ type }))
  const types = (values: Partial<EventFilter>) => filterEvents(events, filter(values)).map(e => e.type)

  it('shows everything without a filter', () => {
    expect(types({})).toEqual(['ladv', 'training', 'social', 'competition', 'ladv_external'])
  })

  it('shows only events of the category, in the given order', () => {
    expect(types({ category: 'competition' })).toEqual(['ladv', 'competition', 'ladv_external'])
    expect(types({ category: 'training' })).toEqual(['training'])
    expect(types({ category: 'social' })).toEqual(['social'])
  })

  const track = event({ raceType: 'track', championshipType: 'bbm', priority: 'A', disciplines: ['L800', 'L1K5'], ageClasses: ['M', 'W35'] })
  const road = event({ raceType: 'road', championshipType: 'none', priority: 'B', isWrc: 1, disciplines: ['S10K'], ageClasses: ['M'] })
  const bare = event({ type: 'competition' })

  it.each<[Partial<EventFilter>, FilterableEvent[]]>([
    [{ raceType: 'track' }, [track]],
    [{ raceType: 'road' }, [road]],
    [{ raceType: 'trail' }, []],
    [{ championshipType: 'bbm' }, [track]],
    [{ championshipType: 'dm' }, []],
    [{ priority: 'B' }, [road]],
    [{ discipline: 'L1K5' }, [track]],
    [{ discipline: 'S10K' }, [road]],
    [{ ageClass: 'M' }, [track, road]],
    [{ ageClass: 'W35' }, [track]],
    [{ isWrc: true }, [road]],
  ])('shows only events matching %o', (values, expected) => {
    expect(filterEvents([track, road, bare], filter({ category: 'competition', ...values }))).toEqual(expected)
  })

  it('shows only events matching all filters at once', () => {
    expect(filterEvents([track, road, bare], filter({ category: 'competition', raceType: 'track', ageClass: 'M' }))).toEqual([track])
    expect(filterEvents([track, road, bare], filter({ category: 'competition', raceType: 'track', isWrc: true }))).toEqual([])
  })
})

describe('filterEvents with a search', () => {
  const evening = event({ name: 'Abendsportfest Mitte', location: 'Stadion am Park', raceType: 'track' })
  const run = event({ type: 'training', name: 'Lockerer Dauerlauf', location: 'Tempelhofer Feld', description: 'Treffpunkt am Stadion' })
  const party = event({ type: 'social', name: 'Läuferfest' })
  const search = (text: string, values: Partial<EventFilter> = {}) =>
    filterEvents([evening, run, party], filter({ search: text, ...values }))

  it.each([
    ['the name', 'dauerlauf', [run]],
    ['the location', 'park', [evening]],
    ['the description', 'treffpunkt', [run]],
    ['any of them', 'stadion', [evening, run]],
  ])('finds events by %s', (_, text, expected) => {
    expect(search(text)).toEqual(expected)
  })

  it('ignores upper and lower case, also for umlauts', () => {
    expect(search('LÄUFER')).toEqual([party])
    expect(search('tempelhofer FELD')).toEqual([run])
  })

  it('ignores spaces around the text, keyboards add them after a suggestion', () => {
    expect(search(' Park ')).toEqual([evening])
    expect(search('   ')).toEqual([evening, run, party])
  })

  it('shows nothing without a match', () => {
    expect(search('Nikolaus')).toEqual([])
  })

  it('applies on top of category and competition filters', () => {
    expect(search('stadion', { category: 'training' })).toEqual([run])
    expect(search('stadion', { category: 'competition', raceType: 'track' })).toEqual([evening])
    expect(search('stadion', { category: 'competition', raceType: 'road' })).toEqual([])
    expect(search('dauerlauf', { category: 'social' })).toEqual([])
  })
})

describe('availableCompetitionFilters', () => {
  const none = { raceType: false, championshipType: false, priority: false, isWrc: false, disciplines: [], ageClasses: [] }

  it('offers nothing without matching events', () => {
    expect(availableCompetitionFilters([])).toEqual(none)
    expect(availableCompetitionFilters([event(), event({ championshipType: 'none' })])).toEqual(none)
  })

  it.each<[Partial<FilterableEvent>, object]>([
    [{ raceType: 'trail' }, { raceType: true }],
    [{ championshipType: 'dm' }, { championshipType: true }],
    [{ priority: 'C' }, { priority: true }],
    [{ isWrc: 1 }, { isWrc: true }],
    [{ disciplines: ['L800'] }, { disciplines: ['L800'] }],
    [{ ageClasses: ['M'] }, { ageClasses: ['M'] }],
  ])('offers a group as soon as one event has it: %o', (values, expected) => {
    expect(availableCompetitionFilters([event(), event(values)])).toEqual({ ...none, ...expected })
  })

  it('ignores events that are no competitions, the filters never find them', () => {
    expect(availableCompetitionFilters([event({ type: 'training', raceType: 'track', priority: 'A', isWrc: 1 })])).toEqual(none)
  })

  it('lists disciplines and age classes once, in the usual order', () => {
    const { disciplines, ageClasses } = availableCompetitionFilters([
      event({ disciplines: ['S10K', 'L800'], ageClasses: ['W', 'M35'] }),
      event({ disciplines: ['L100', 'L800'], ageClasses: ['M', 'M35', 'MJU20'] }),
    ])
    expect(disciplines).toEqual(['L100', 'L800', 'S10K'])
    expect(ageClasses).toEqual(['MJU20', 'M', 'M35', 'W'])
  })

  it('leaves out what a running club does not need', () => {
    expect(availableCompetitionFilters([event({ disciplines: ['TWEI', 'H110'], ageClasses: ['WKU12', 'M11'] })])).toEqual(none)
  })

  it('leaves out unknown codes, the address would lose them', () => {
    expect(availableCompetitionFilters([event({ disciplines: ['L801'], ageClasses: ['M36'] })])).toEqual(none)
  })
})
