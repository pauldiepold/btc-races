import type { schema } from 'hub:db'
import { diffEventCoreFields, toEventCoreSnapshot, type EventCoreSnapshot } from '~~/shared/utils/event/diff-event-core-fields'
import { notify, type NotifyDb } from './service'
import { eventDateFields, eventLocationFields } from './payload-helpers'
import { recipients } from './recipients'
import { isEventPast } from '~~/shared/utils/event/deadlines'
import { formatEventDays } from '~~/shared/utils/event/events'
import { NOTIFIED_STATUSES } from '~~/shared/utils/registration/registration'

type EventAfter = EventCoreSnapshot & Pick<typeof schema.events.$inferSelect, 'id' | 'name' | 'type' | 'cancelledAt'>

/** Erster und letzter Tag stehen in der Nachricht zusammen, auch wenn sich beide ändern. */
function describeChanges(before: EventCoreSnapshot, after: EventCoreSnapshot) {
  const changes = new Map(diffEventCoreFields(before, after).map(change => [change.field, change]))
  const startTime = changes.get('startTime')
  const location = changes.get('location')
  return [
    ...(changes.has('date') || changes.has('endDate')
      ? [{ field: 'date' as const, label: 'Datum', before: formatEventDays(before), after: formatEventDays(after) }]
      : []),
    ...(startTime ? [{ ...startTime, field: 'startTime' as const, label: 'Uhrzeit' }] : []),
    ...(location ? [{ ...location, field: 'location' as const, label: 'Ort' }] : []),
  ]
}

/**
 * Vergleicht Event-Kernfelder, prüft Guards (cancelled, past) und feuert
 * `event_changed`-Notifications an die angemeldeten Mitglieder. Inaktive
 * Mitglieder werden zentral im Worker ausgeschlossen (ADR-0003).
 *
 * Das Formular kündigt die Nachricht mit `notifiedCount` an; beide müssen gleich entscheiden.
 *
 * Wird vom `server/events/`-Modul (Patch, Sync) gerufen.
 */
export async function notifyEventChanged(
  eventBefore: EventCoreSnapshot,
  eventAfter: EventAfter,
  actorUserId: number | undefined,
  db: NotifyDb,
  now?: Date,
): Promise<void> {
  if (eventAfter.cancelledAt != null) return
  if (isEventPast(eventAfter, now)) return

  const changes = describeChanges(toEventCoreSnapshot(eventBefore), toEventCoreSnapshot(eventAfter))
  if (changes.length === 0) return

  const eventRecipients = await recipients.registeredFor(
    eventAfter.id,
    { statuses: NOTIFIED_STATUSES },
    db,
  )
  if (eventRecipients.length === 0) return

  const siteUrl = useRuntimeConfig().public.siteUrl

  await notify({
    type: 'event_changed',
    recipients: eventRecipients,
    actorUserId,
    payload: {
      eventName: eventAfter.name,
      eventType: eventAfter.type,
      eventLink: `${siteUrl}/${encodeEventId(eventAfter.id)}`,
      ...eventDateFields(eventAfter),
      ...await eventLocationFields(eventAfter, db),
      changes,
    },
    eventId: eventAfter.id,
  }, db)
}
