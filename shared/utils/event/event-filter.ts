import type { EventListEntry } from '../../types/events'
import { eventTypeCapabilities } from './event-types/capabilities'
import { compactQuery, firstQueryValue, readQueryName, writeQueryName, type QueryValue } from '../filter-query'
import {
  ageClassSortIndex,
  disciplineSortIndex,
  isRunningDiscipline,
  LADV_AGE_CLASS_LABELS,
  LADV_DISCIPLINE_LABELS,
  ladvAgeClassLabel,
} from '../ladv/ladv-labels'
import type { EventCategory } from '../registration/registration'

/** Nur die Art, für Listen ohne weitere Filter und Suche. */
export interface CategoryFilter {
  category: EventCategory | null
}

/** Alles, wonach sich die Eventliste einschränken lässt: Art, weitere Filter und Suche. */
export interface EventFilter extends CategoryFilter, CompetitionFilters {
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

/** Tipp auf eine Art: wählt sie oder hebt sie auf. */
export function toggleCategory(filter: CategoryFilter, category: EventCategory): CategoryFilter {
  return { category: filter.category === category ? null : category }
}

/** Wie `toggleCategory` für die Eventliste. Die weiteren Filter überstehen beides nicht. */
export function toggleEventCategory(filter: EventFilter, category: EventCategory): EventFilter {
  return { ...filter, ...noCompetitionFilters, ...toggleCategory(filter, category) }
}

/** Setzt oder entfernt weitere Filter. Ist danach einer gesetzt, ist „Wettkampf“ gewählt, sonst bleibt die Art. */
export function setCompetitionFilters(filter: EventFilter, changes: Partial<CompetitionFilters>): EventFilter {
  return withMatchingCategory({ ...filter, ...changes })
}

function withMatchingCategory(filter: EventFilter): EventFilter {
  return activeCompetitionFilters(filter).length ? { ...filter, category: 'competition' } : filter
}

/** Welche weiteren Filter gesetzt sind, in der Reihenfolge des Sheets. */
export function activeCompetitionFilters(filter: CompetitionFilters): (keyof CompetitionFilters)[] {
  return (Object.keys(noCompetitionFilters) as (keyof CompetitionFilters)[]).filter(key => filter[key])
}

/** Was die Filter von einem Event wissen müssen. */
export type FilterableEvent = Pick<
  EventListEntry,
  'type' | 'name' | 'location' | 'description' | 'raceType' | 'championshipType' | 'priority' | 'isWrc' | 'disciplines' | 'ageClasses'
>

const categoryOf = (event: FilterableEvent) => eventTypeCapabilities[event.type].category

/** Events, die zu Suche und allen gesetzten Filtern passen, in unveränderter Reihenfolge. */
export function filterEvents<T extends FilterableEvent>(events: readonly T[], filter: EventFilter): T[] {
  // Handy-Tastaturen hängen nach einem Vorschlag ein Leerzeichen an.
  const search = filter.search.trim().toLowerCase()

  return events.filter(event =>
    (!filter.category || categoryOf(event) === filter.category)
    && (!filter.raceType || event.raceType === filter.raceType)
    && (!filter.championshipType || event.championshipType === filter.championshipType)
    && (!filter.priority || event.priority === filter.priority)
    && (!filter.discipline || event.disciplines.includes(filter.discipline))
    && (!filter.ageClass || event.ageClasses.includes(filter.ageClass))
    && (!filter.isWrc || !!event.isWrc)
    && (!search || [event.name, event.location, event.description].some(text => text?.toLowerCase().includes(search))),
  )
}

/** Weitere Filter, zu denen es Events gibt: je Gruppe ja oder nein, bei LADV-Codes die Auswahl. */
export interface AvailableCompetitionFilters {
  raceType: boolean
  championshipType: boolean
  priority: boolean
  isWrc: boolean
  disciplines: string[]
  ageClasses: string[]
}

/** Gedacht für alle geladenen Events, nicht für die schon gefilterten. */
export function availableCompetitionFilters(events: readonly FilterableEvent[]): AvailableCompetitionFilters {
  const competitions = events.filter(event => categoryOf(event) === 'competition')
  // Unbekannte Codes fehlen: Sie gingen über die Adresse verloren.
  const codes = (labels: Record<string, string>, values: string[]) =>
    [...new Set(values)].filter(code => Object.hasOwn(labels, code))

  return {
    raceType: competitions.some(event => event.raceType),
    championshipType: competitions.some(event => event.championshipType && event.championshipType !== 'none'),
    priority: competitions.some(event => event.priority),
    isWrc: competitions.some(event => event.isWrc),
    disciplines: codes(LADV_DISCIPLINE_LABELS, competitions.flatMap(event => event.disciplines))
      .filter(isRunningDiscipline)
      .sort((a, b) => disciplineSortIndex(a) - disciplineSortIndex(b)),
    ageClasses: codes(LADV_AGE_CLASS_LABELS, competitions.flatMap(event => event.ageClasses))
      .filter(code => !ladvAgeClassLabel(code).includes('Kinder'))
      .sort((a, b) => ageClassSortIndex(a) - ageClassSortIndex(b)),
  }
}

// ─── Adresse ──────────────────────────────────────────────────────────────────

/** Wert in der Adresse → Wert im Filter. */
const CATEGORIES = { wettkampf: 'competition', training: 'training', social: 'social' } as const
const RACE_TYPES = { bahn: 'track', strasse: 'road', trail: 'trail' } as const
const CHAMPIONSHIP_TYPES = { bbm: 'bbm', ndm: 'ndm', dm: 'dm' } as const
const PRIORITIES = { A: 'A', B: 'B', C: 'C' } as const

function readCode(labels: Record<string, string>, value: QueryValue): string | null {
  const code = firstQueryValue(value)
  return code !== null && Object.hasOwn(labels, code) ? code : null
}

/** Nur die Art aus den Query-Parametern, im Format der Eventliste. Alles andere entfällt. */
export function parseCategoryFilter(query: Record<string, QueryValue>): CategoryFilter {
  return { category: readQueryName(CATEGORIES, query.art) }
}

/** Gegenstück zu `parseCategoryFilter`. */
export function categoryFilterQuery({ category }: CategoryFilter): Record<string, string> {
  return compactQuery({ art: writeQueryName(CATEGORIES, category) })
}

interface AddressOptions {
  /** Gäste sehen nur Wettkämpfe. Für sie steht keine Art in der Adresse, und eine fremde zählt nicht. */
  guest?: boolean
}

/** Filter aus den Query-Parametern der Adresse. Unbekanntes entfällt, bei Widersprüchen gewinnt die Art. */
export function parseEventFilter(query: Record<string, QueryValue>, { guest = false }: AddressOptions = {}): EventFilter {
  const category = guest ? null : parseCategoryFilter(query).category
  const filter: EventFilter = { ...emptyEventFilter, category, search: firstQueryValue(query.suche) ?? '' }
  if (category && category !== 'competition') return filter

  return withMatchingCategory({
    ...filter,
    // „strecke“ hieß es bis #380, solche Links gibt es noch.
    raceType: readQueryName(RACE_TYPES, query.untergrund) ?? readQueryName(RACE_TYPES, query.strecke),
    championshipType: readQueryName(CHAMPIONSHIP_TYPES, query.meisterschaft),
    priority: readQueryName(PRIORITIES, query.prioritaet),
    discipline: readCode(LADV_DISCIPLINE_LABELS, query.disziplin),
    ageClass: readCode(LADV_AGE_CLASS_LABELS, query.altersklasse),
    isWrc: firstQueryValue(query.wrc) === '1',
  })
}

/** Query-Parameter zum Filter, nur für das, was gesetzt ist. Gegenstück zu `parseEventFilter`. */
export function eventFilterQuery(filter: EventFilter, { guest = false }: AddressOptions = {}): Record<string, string> {
  const query = {
    ...(guest ? {} : categoryFilterQuery(filter)),
    untergrund: writeQueryName(RACE_TYPES, filter.raceType),
    meisterschaft: writeQueryName(CHAMPIONSHIP_TYPES, filter.championshipType),
    prioritaet: writeQueryName(PRIORITIES, filter.priority),
    disziplin: filter.discipline,
    altersklasse: filter.ageClass,
    wrc: filter.isWrc ? '1' : undefined,
    suche: filter.search,
  }
  return compactQuery(query)
}
