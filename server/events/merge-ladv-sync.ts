import { moveFirstDay } from '~~/shared/utils/event/event-days'
import { normalizeLadvData } from '~~/shared/utils/ladv/ladv'
import { ladvFieldList } from '~~/shared/utils/ladv/ladv-fields'
import type { LadvAusschreibung, NormalizedLadvData } from '~~/shared/types/ladv'
import type { EventInsert, EventRow } from './persistence'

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

  for (const field of ladvFieldList) {
    if (field.singleDayOnly && dbEvent.endDate) continue

    const newValue = field.fromLadv(ladvData)
    const dbValue = field.eventValue(dbEvent)
    if (newValue === dbValue) continue

    if (field.mode === 'ladv-always') {
      updates[field.column] = newValue
      continue
    }

    if (field.keepWhenMissing && newValue === null) continue

    const lastSeenValue = lastSeen ? field.fromLadv(lastSeen) : null
    if (dbValue === lastSeenValue) {
      updates[field.column] = newValue
    }
  }

  if (dbEvent.date && dbEvent.endDate && 'date' in updates) {
    const from = { date: dbEvent.date.slice(0, 10), endDate: dbEvent.endDate }
    updates.endDate = moveFirstDay(from, ladvData.date).endDate
  }

  return updates as Partial<EventInsert>
}
