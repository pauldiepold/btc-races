import type { RegistrationDisciplinePair } from '../../types/db'
import type { LadvWettbewerb } from '../../types/ladv'
import { pickAgeClass } from '../ladv/ladv-age-class'
import { ageClassSortIndex, compareDisciplines, ladvAgeClassLabel, ladvDisciplineLabel, sortAgeClassItems } from '../ladv/ladv-labels'

/**
 * Disziplinauswahl: Checkbox je Disziplin mit Altersklasse. Die Auswahl selbst sind
 * schlichte Paare wie in Wunschstand und LADV-Stand; eine leere Altersklasse heißt
 * „noch zu wählen“.
 */

export interface Athlete {
  birthYear: number | null
  gender: 'm' | 'w' | null
}

export interface DisciplineOption {
  discipline: string
  label: string
  /** `false`: steht nur wegen `keep` in der Liste, nicht (mehr) in der Ausschreibung. */
  offered: boolean
  ageClasses: { value: string, label: string, offered: boolean }[]
  /** Beim Auswählen vorbelegt; leer, wenn keine zum Mitglied passt. */
  defaultAgeClass: string
}

type Competition = Pick<LadvWettbewerb, 'disziplinNew' | 'klasseNew'>

/** Ausgeschriebene Wettbewerbe, jede Disziplin einmal mit ihren Altersklassen. */
export function competitionsByDiscipline(wettbewerbe: readonly Competition[]) {
  return [...groupOffer(wettbewerbe)].map(([discipline, ageClasses]) => ({
    discipline,
    label: ladvDisciplineLabel(discipline),
    ageClasses: [...new Set(ageClasses)].sort((a, b) => ageClassSortIndex(a) - ageClassSortIndex(b)),
  })).sort(compareDisciplines)
}

/** Zeilen der Auswahl aus der Ausschreibung, jede Disziplin einmal. */
export function disciplineOptions({ wettbewerbe, athlete, eventDate, keep = [] }: {
  wettbewerbe: readonly Competition[]
  athlete: Athlete
  eventDate: string | null
  /** Bleiben wählbar, auch wenn sie nicht mehr ausgeschrieben sind (Wunschstand, LADV-Stand). */
  keep?: readonly RegistrationDisciplinePair[]
}): DisciplineOption[] {
  const year = eventDate ? Number(eventDate.slice(0, 4)) : new Date().getFullYear()
  const offer = groupOffer(wettbewerbe)
  const kept = groupAgeClasses(keep)
  // Ohne Wettbewerbe in den LADV-Daten ist das Angebot unbekannt, nicht leer.
  const offerKnown = offer.size > 0

  return [...new Set([...offer.keys(), ...kept.keys()])].map((discipline) => {
    const offered = offer.get(discipline) ?? []
    const previous = kept.get(discipline) ?? []
    return {
      discipline,
      label: ladvDisciplineLabel(discipline),
      offered: !offerKnown || offered.length > 0,
      ageClasses: sortAgeClassItems([...new Set([...offered, ...previous])].map(value => ({
        value,
        label: ladvAgeClassLabel(value),
        offered: !offerKnown || offered.includes(value),
      }))),
      defaultAgeClass: offered.length ? pickAgeClass(offered, athlete, year) : previous[0]!,
    }
  }).sort(compareDisciplines)
}

function groupOffer(wettbewerbe: readonly Competition[]) {
  return groupAgeClasses(wettbewerbe.map(w => ({ discipline: w.disziplinNew, ageClass: w.klasseNew })))
}

function groupAgeClasses(pairs: readonly RegistrationDisciplinePair[]): Map<string, string[]> {
  const groups = new Map<string, string[]>()
  for (const { discipline, ageClass } of pairs) {
    const group = groups.get(discipline)
    if (group) group.push(ageClass)
    else groups.set(discipline, [ageClass])
  }
  return groups
}

/** Vorbelegung aus einer früheren Anmeldung, auf das beschränkt, was noch ausgeschrieben ist. */
export function previousSelection(
  previous: readonly RegistrationDisciplinePair[],
  options: readonly DisciplineOption[],
): RegistrationDisciplinePair[] {
  return [...groupAgeClasses(previous)].flatMap(([discipline, [ageClass]]) => {
    const option = options.find(o => o.discipline === discipline)
    if (!option?.offered) return []
    const stillOffered = option.ageClasses.some(a => a.value === ageClass && a.offered)
    return { discipline, ageClass: stillOffered ? ageClass! : option.defaultAgeClass }
  })
}

export function toggleDiscipline(
  selection: readonly RegistrationDisciplinePair[],
  { discipline, defaultAgeClass }: Pick<DisciplineOption, 'discipline' | 'defaultAgeClass'>,
): RegistrationDisciplinePair[] {
  const others = selection.filter(d => d.discipline !== discipline)
  return others.length < selection.length ? others : [...others, { discipline, ageClass: defaultAgeClass }]
}

export function setAgeClass(
  selection: readonly RegistrationDisciplinePair[],
  discipline: string,
  ageClass: string,
): RegistrationDisciplinePair[] {
  const index = selection.findIndex(d => d.discipline === discipline)
  return selection
    .filter((d, i) => d.discipline !== discipline || i === index)
    .map(d => d.discipline === discipline ? { discipline, ageClass } : d)
}

/** Was fehlt, damit sich die Auswahl abschicken lässt; `null`, wenn nichts fehlt. */
export function selectionIssue(selection: readonly RegistrationDisciplinePair[]): string | null {
  if (!selection.length) return 'Wähle mindestens eine Disziplin'
  const incomplete = selection.find(d => !d.ageClass)
  return incomplete ? `Wähle eine Altersklasse für ${ladvDisciplineLabel(incomplete.discipline)}` : null
}

/** Gleiche Disziplinen mit gleichen Altersklassen, unabhängig von der Reihenfolge. */
export function sameDisciplines(
  a: readonly RegistrationDisciplinePair[],
  b: readonly RegistrationDisciplinePair[],
): boolean {
  const key = (pairs: readonly RegistrationDisciplinePair[]) =>
    pairs.map(p => `${p.discipline}:${p.ageClass}`).sort().join('|')
  return key(a) === key(b)
}
