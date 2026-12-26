import type { Event } from '../../types/db'
import type { NormalizedLadvData } from '../../types/ladv'

interface LadvField<Value> {
  /**
   * `ladv-protected`: Weicht unser Wert ab, bleibt er beim Sync stehen, und die Anzeige weist darauf hin.
   * `ladv-always`: LADV gilt immer, eine Abweichung gibt es nicht.
   */
  mode: 'ladv-protected' | 'ladv-always'
  fromLadv: (data: NormalizedLadvData) => unknown
  /** Bringt unseren Wert in die Form von `fromLadv`. Ohne Angabe unverändert. */
  fromEvent?: (value: Value) => unknown
  /** Nennt LADV keinen Wert, ist das keine Abweichung, und unserer bleibt stehen. */
  keepWhenMissing?: boolean
  /** Gibt es bei mehrtägigen Events nicht. */
  singleDayOnly?: boolean
  /** Nur Anzeige: Das Formular schneidet Leerraum am Rand ab, „Übernehmen“ bliebe sonst ohne Wirkung. */
  ignoreOuterSpace?: boolean
}

const toDay = (value: string | null) => value?.slice(0, 10) ?? null

/**
 * Welches Feld eines Events aus welchem LADV-Feld kommt, für Sync (`mergeLadvSync`) und Anzeige
 * (`detectLadvDiff`). `championshipType` fehlt bewusst: LADV nennt ihn nicht zuverlässig.
 */
export const LADV_FIELDS = {
  name: {
    mode: 'ladv-protected',
    fromLadv: d => d.name,
    ignoreOuterSpace: true,
  },
  date: {
    mode: 'ladv-protected',
    fromLadv: d => d.date,
    fromEvent: toDay,
  },
  startTime: {
    mode: 'ladv-protected',
    fromLadv: d => d.start_time,
    keepWhenMissing: true,
    singleDayOnly: true,
  },
  location: {
    mode: 'ladv-protected',
    fromLadv: d => d.location,
    fromEvent: (value: string | null) => value ?? '',
    ignoreOuterSpace: true,
  },
  registrationDeadline: {
    mode: 'ladv-protected',
    fromLadv: d => d.registration_deadline,
    fromEvent: toDay,
  },
  raceType: {
    mode: 'ladv-protected',
    fromLadv: d => d.race_type,
  },
  isWrc: {
    mode: 'ladv-always',
    fromLadv: d => d.is_wrc,
  },
} satisfies { [Column in keyof Event]?: LadvField<Event[Column]> }

type LadvFields = typeof LADV_FIELDS
export type LadvColumn = keyof LadvFields

/** Felder, die von LADV abweichen dürfen. */
export type LadvProtectedColumn = {
  [Column in LadvColumn]: LadvFields[Column]['mode'] extends 'ladv-protected' ? Column : never
}[LadvColumn]

/** Wert aus LADV je Feld. */
export type LadvValues = { [Column in LadvColumn]: NonNullable<ReturnType<LadvFields[Column]['fromLadv']>> }

/** Die Zuordnung als Liste, `eventValue` liest unseren Wert in der Form von `fromLadv`. */
export const ladvFieldList = (Object.entries(LADV_FIELDS) as Array<[LadvColumn, LadvField<unknown>]>)
  .map(([column, { fromEvent, ...field }]) => ({
    ...field,
    column,
    eventValue: (event: Partial<Record<LadvColumn, unknown>>) => fromEvent ? fromEvent(event[column]) : event[column],
  }))
