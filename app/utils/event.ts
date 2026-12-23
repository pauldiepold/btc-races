import type { CompetitionFilters } from '~~/shared/utils/event-filter'
import { ladvAgeClassLabel, ladvDisciplineLabel } from '~~/shared/utils/ladv-labels'
import { EVENT_CATEGORIES, type EventCategory } from '~~/shared/utils/registration'

export const eventTypeIcons: Record<string, string> = {
  ladv: 'i-ph-trophy',
  ladv_external: 'i-ph-trophy',
  competition: 'i-ph-trophy',
  training: 'i-ph-person-simple-run',
  social: 'i-ph-users-three',
}

export const eventCategoryLabels: Record<EventCategory, string> = {
  competition: 'Wettkampf',
  training: 'Training',
  social: 'Social',
}

export const eventCategoryIcons: Record<EventCategory, string> = {
  competition: 'i-ph-trophy',
  training: 'i-ph-person-simple-run',
  social: 'i-ph-users-three',
}

/** Für Sätze wie „Kein Wettkampf in deinen Anmeldungen“ und „Wettkämpfe ansehen“ */
export const eventCategoryNouns: Record<EventCategory, { none: string, plural: string }> = {
  competition: { none: 'Kein Wettkampf', plural: 'Wettkämpfe' },
  training: { none: 'Kein Training', plural: 'Trainings' },
  social: { none: 'Kein Social-Event', plural: 'Social-Events' },
}

/** Art-Filter als Einträge für `AppFilterBar` */
export const eventCategoryOptions = EVENT_CATEGORIES.map(value => ({
  value,
  label: eventCategoryLabels[value],
  icon: eventCategoryIcons[value],
}))

export const eventRaceTypeLabels: Record<string, string> = {
  track: 'Bahn',
  road: 'Straße',
  trail: 'Trail',
}

export const eventChampionshipLabels: Record<string, string> = {
  bbm: 'BBM',
  ndm: 'NDM',
  dm: 'DM',
}

/** Ausgeschrieben, für die Angaben der Event-Seite. */
export const eventChampionshipNames: Record<string, string> = {
  bbm: 'Berlin-Brandenburgische Meisterschaft (BBM)',
  ndm: 'Norddeutsche Meisterschaft (NDM)',
  dm: 'Deutsche Meisterschaft (DM)',
}

/** Ein gesetzter weiterer Filter in Worten, verständlich auch ohne seine Überschrift. */
export function competitionFilterLabel(filter: CompetitionFilters, key: keyof CompetitionFilters): string {
  switch (key) {
    case 'raceType': return eventRaceTypeLabels[filter.raceType!]!
    case 'championshipType': return eventChampionshipLabels[filter.championshipType!]!
    case 'priority': return `Priorität ${filter.priority}`
    case 'discipline': return ladvDisciplineLabel(filter.discipline!)
    case 'ageClass': return ladvAgeClassLabel(filter.ageClass!)
    case 'isWrc': return 'WRC'
  }
}
