import { eventTypeCapabilities } from './event-types/capabilities'
import { LADV_AGE_CLASS_LABELS, LADV_DISCIPLINE_LABELS } from './ladv-labels'
import type { EventCategory, EventType } from './registration'

/** Alles, wonach sich die Eventliste einschränken lässt: Art, weitere Filter und Suche. */
export interface EventFilter extends CompetitionFilters {
  category: EventCategory | null
  search: string
}

/** Die weiteren Filter. Sie gelten nur für Wettkämpfe. */
export interface CompetitionFilters {
  raceType: 'track' | 'road' | 'trail' | null
  championshipType: 'bbm' | 'ndm' | 'dm' | null
  priority: 'A' | 'B' | 'C' | null
  /** LADV-Code */
  discipline: string | null
  /** LADV-Code */
  ageClass: string | null
  isWrc: boolean
}

export const noCompetitionFilters: Readonly<CompetitionFilters> = {
  raceType: null,
  championshipType: null,
  priority: null,
  discipline: null,
  ageClass: null,
  isWrc: false,
}

export const emptyEventFilter: Readonly<EventFilter> = { category: null, ...noCompetitionFilters, search: '' }

/** Tipp auf eine Art: wählt sie oder hebt sie auf. Die weiteren Filter überstehen beides nicht. */
export function toggleEventCategory(filter: EventFilter, category: EventCategory): EventFilter {
  return { ...filter, ...noCompetitionFilters, category: filter.category === category ? null : category }
}

/** Setzt oder entfernt weitere Filter. Ist danach einer gesetzt, ist „Wettkampf“ gewählt, sonst bleibt die Art. */
export function setCompetitionFilters(filter: EventFilter, changes: Partial<CompetitionFilters>): EventFilter {
  return withMatchingCategory({ ...filter, ...changes })
}

function withMatchingCategory(filter: EventFilter): EventFilter {
  const filtersCompetitions = (Object.keys(noCompetitionFilters) as (keyof CompetitionFilters)[]).some(key => filter[key])
  return filtersCompetitions ? { ...filter, category: 'competition' } : filter
}

/** Events, die zum Filter passen, in unveränderter Reihenfolge. */
export function filterEvents<T extends { type: EventType }>(events: readonly T[], filter: EventFilter): T[] {
  return events.filter(event => !filter.category || eventTypeCapabilities[event.type].category === filter.category)
}

// ─── Adresse ──────────────────────────────────────────────────────────────────

/** Wert in der Adresse → Wert im Filter. */
const CATEGORIES = { wettkampf: 'competition', training: 'training', social: 'social' } as const
const RACE_TYPES = { bahn: 'track', strasse: 'road', trail: 'trail' } as const
const CHAMPIONSHIP_TYPES = { bbm: 'bbm', ndm: 'ndm', dm: 'dm' } as const
const PRIORITIES = { A: 'A', B: 'B', C: 'C' } as const

type QueryValue = string | null | undefined | (string | null)[]

const first = (value: QueryValue) => (Array.isArray(value) ? value[0] : value) || null

function read<T>(values: Record<string, T>, value: QueryValue): T | null {
  const name = first(value)
  return name !== null && Object.hasOwn(values, name) ? values[name]! : null
}

function readCode(labels: Record<string, string>, value: QueryValue): string | null {
  const code = first(value)
  return code !== null && Object.hasOwn(labels, code) ? code : null
}

function write<T>(values: Record<string, T>, value: T | null): string | undefined {
  return Object.keys(values).find(name => values[name] === value)
}

interface AddressOptions {
  /** Gäste sehen nur Wettkämpfe. Für sie steht keine Art in der Adresse, und eine fremde zählt nicht. */
  guest?: boolean
}

/** Filter aus den Query-Parametern der Adresse. Unbekanntes entfällt, bei Widersprüchen gewinnt die Art. */
export function parseEventFilter(query: Record<string, QueryValue>, { guest = false }: AddressOptions = {}): EventFilter {
  const category = guest ? null : read(CATEGORIES, query.art)
  const filter: EventFilter = { ...emptyEventFilter, category, search: first(query.suche) ?? '' }
  if (category && category !== 'competition') return filter

  return withMatchingCategory({
    ...filter,
    raceType: read(RACE_TYPES, query.strecke),
    championshipType: read(CHAMPIONSHIP_TYPES, query.meisterschaft),
    priority: read(PRIORITIES, query.prioritaet),
    discipline: readCode(LADV_DISCIPLINE_LABELS, query.disziplin),
    ageClass: readCode(LADV_AGE_CLASS_LABELS, query.altersklasse),
    isWrc: first(query.wrc) === '1',
  })
}

/** Query-Parameter zum Filter, nur für das, was gesetzt ist. Gegenstück zu `parseEventFilter`. */
export function eventFilterQuery(filter: EventFilter, { guest = false }: AddressOptions = {}): Record<string, string> {
  const query = {
    art: guest ? undefined : write(CATEGORIES, filter.category),
    strecke: write(RACE_TYPES, filter.raceType),
    meisterschaft: write(CHAMPIONSHIP_TYPES, filter.championshipType),
    prioritaet: write(PRIORITIES, filter.priority),
    disziplin: filter.discipline,
    altersklasse: filter.ageClass,
    wrc: filter.isWrc ? '1' : undefined,
    suche: filter.search,
  }
  return Object.fromEntries(Object.entries(query).filter((entry): entry is [string, string] => !!entry[1]))
}
