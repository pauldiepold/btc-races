import type { schema } from 'hub:db'
import { diffEventCoreFields, toEventCoreSnapshot, type EventCoreSnapshot } from '~~/shared/utils/event/diff-event-core-fields'
import { notify, type NotifyDb } from './service'
import { eventDateFields, eventLocationFields } from './payload-helpers'
import { recipients } from './recipients'
import { NOTIFIED_STATUSES } from '~~/shared/utils/registration/registration'

type EventAfter = EventCoreSnapshot & Pick<typeof schema.events.$inferSelect, 'id' | 'name' | 'type'>

/** Erster und letzter Tag stehen in der Nachricht zusammen, auch wenn sich beide ändern. */
function describeChanges(before: EventCoreSnapshot, after: EventCoreSnapshot) {
  const changes = new Map(diffEventCoreFields(before, after).map(change => [change.field, change]))
  const startTime = changes.get('startTime')
  const location = changes.get('location')
  return [
    ...(changes.has('date') || changes.has('endDate')
      ? [{ field: 'date' as const, before: eventDateFields(before).eventDate ?? null, after: eventDateFields(after).eventDate ?? null }]
      : []),
    ...(startTime ? [{ ...startTime, field: 'startTime' as const }] : []),
    ...(location ? [{ ...location, field: 'location' as const }] : []),
  ]
}

/**
 * Schickt `event_changed` mit den Änderungen an die angemeldeten Mitglieder. Ob es die Nachricht
 * gibt, entscheidet vorher `isEventChangeAnnounced`. Inaktive Mitglieder schließt erst der Worker
 * aus (ADR-0003).
 */
export async function notifyEventChanged(
  eventBefore: EventCoreSnapshot,
  eventAfter: EventAfter,
  actorUserId: number | undefined,
  db: NotifyDb,
): Promise<void> {
  const changes = describeChanges(toEventCoreSnapshot(eventBefore), toEventCoreSnapshot(eventAfter))
  const siteUrl = useRuntimeConfig().public.siteUrl

  await notify({
    type: 'event_changed',
    recipients: await recipients.registeredFor(eventAfter.id, { statuses: NOTIFIED_STATUSES }, db),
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
