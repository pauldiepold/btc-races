import { normalizeLadvData } from '~~/server/utils/ladv'
import { moveFirstDay } from '~~/shared/utils/event/event-days'
import type { LadvAusschreibung, NormalizedLadvData } from '~~/shared/types/ladv'
import type { EventInsert, EventRow } from './persistence'

export type LadvFieldMode = 'ladv-protected' | 'ladv-always'

export type LadvFieldRule = {
  column: keyof EventInsert
  mode: LadvFieldMode
  fromDb: (event: EventRow) => unknown
  fromLadv: (data: NormalizedLadvData) => unknown
  /** Nennt LADV keinen Wert mehr, bleibt unserer stehen. Ein späterer, anderer LADV-Wert gilt dann als Abweichung. */
  keepWhenMissing?: boolean
  /** Gibt es bei mehrtägigen Events nicht. */
  singleDayOnly?: boolean
}

export const LADV_FIELD_RULES: ReadonlyArray<LadvFieldRule> = [
  {
    column: 'name',
    mode: 'ladv-protected',
    fromDb: e => e.name,
    fromLadv: d => d.name,
  },
  {
    column: 'date',
    mode: 'ladv-protected',
    fromDb: e => e.date?.slice(0, 10) ?? null,
    fromLadv: d => d.date,
  },
  {
    column: 'location',
    mode: 'ladv-protected',
    fromDb: e => e.location ?? '',
    fromLadv: d => d.location,
  },
  {
    column: 'registrationDeadline',
    mode: 'ladv-protected',
    fromDb: e => e.registrationDeadline?.slice(0, 10) ?? null,
    fromLadv: d => d.registration_deadline,
  },
  {
    column: 'raceType',
    mode: 'ladv-protected',
    fromDb: e => e.raceType,
    fromLadv: d => d.race_type,
  },
  {
    column: 'startTime',
    mode: 'ladv-protected',
    fromDb: e => e.startTime,
    fromLadv: d => d.start_time,
    keepWhenMissing: true,
    singleDayOnly: true,
  },
  {
    column: 'isWrc',
    mode: 'ladv-always',
    fromDb: e => e.isWrc,
    fromLadv: d => d.is_wrc,
  },
]

/**
 * Nur, was sich wirklich ändert: Unveränderte Werte würden beim Schreiben fremde Änderungen überdecken.
 * LADV kennt keinen letzten Tag. Ein mehrtägiges Event bleibt mehrtägig: Es bekommt keine Startzeit,
 * und der letzte Tag wandert mit dem ersten mit.
 */
export function mergeLadvSync(
  dbEvent: EventRow,
  ladvData: NormalizedLadvData,
): Partial<EventInsert> {
  const lastSeen = dbEvent.ladvData
    ? normalizeLadvData(dbEvent.ladvData as LadvAusschreibung)
    : null

  const updates: Partial<Record<keyof EventInsert, unknown>> = {}

  for (const rule of LADV_FIELD_RULES) {
    if (rule.singleDayOnly && dbEvent.endDate) continue

    const newValue = rule.fromLadv(ladvData)
    const dbValue = rule.fromDb(dbEvent)
    if (newValue === dbValue) continue

    if (rule.mode === 'ladv-always') {
      updates[rule.column] = newValue
      continue
    }

    if (rule.keepWhenMissing && newValue === null) continue

    const lastSeenValue = lastSeen ? rule.fromLadv(lastSeen) : null
    if (dbValue === lastSeenValue) {
      updates[rule.column] = newValue
    }
  }

  if (dbEvent.date && dbEvent.endDate && 'date' in updates) {
    const from = { date: dbEvent.date.slice(0, 10), endDate: dbEvent.endDate }
    updates.endDate = moveFirstDay(from, ladvData.date).endDate
  }

  return updates as Partial<EventInsert>
}
