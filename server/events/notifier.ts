import type { AppDb, EventRow } from './persistence'
import type { NewEventNotificationType } from '~~/shared/types/notifications'
import type { EventCoreSnapshot } from '~~/shared/utils/event/diff-event-core-fields'
import { NOTIFIED_STATUSES } from '~~/shared/utils/registration/registration'

type EventNotification
  = | { type: NewEventNotificationType | 'event_uncanceled', actorUserId: number }
  // Ohne `actorUserId` kommt die Nachricht aus dem LADV-Sync.
    | { type: 'event_canceled', actorUserId?: number }
    | { type: 'event_changed', eventBefore: EventCoreSnapshot, actorUserId?: number }

/** Verschickt eine Nachricht zum Event. Ob es eine gibt, entscheidet der Aufrufer. Ein Fehler hält ihn nicht auf. */
export async function dispatchEventNotification(notification: EventNotification, dbEvent: EventRow, db: AppDb): Promise<void> {
  try {
    const { notify } = await import('~~/server/notifications/service')
    const { buildEventPayload } = await import('~~/server/notifications/payload-helpers')
    const { recipients } = await import('~~/server/notifications/recipients')

    const siteUrl = useRuntimeConfig().public.siteUrl

    switch (notification.type) {
      case 'event_changed': {
        const { notifyEventChanged } = await import('~~/server/notifications/event-changed')
        await notifyEventChanged(notification.eventBefore, dbEvent, notification.actorUserId, db)
        break
      }

      case 'new_competition':
      case 'new_training':
      case 'new_social': {
        await notify({
          type: notification.type,
          recipients: await recipients.allMembers(db),
          actorUserId: notification.actorUserId,
          payload: await buildEventPayload(dbEvent, siteUrl, db),
          eventId: dbEvent.id,
        }, db)
        break
      }

      case 'event_canceled': {
        await notify({
          type: 'event_canceled',
          recipients: await recipients.registeredFor(dbEvent.id, { statuses: NOTIFIED_STATUSES }, db),
          actorUserId: notification.actorUserId,
          payload: {
            ...await buildEventPayload(dbEvent, siteUrl, db),
            reason: dbEvent.cancelReason ?? undefined,
          },
          eventId: dbEvent.id,
        }, db)
        break
      }

      case 'event_uncanceled': {
        await notify({
          type: 'event_uncanceled',
          recipients: await recipients.registeredFor(dbEvent.id, { statuses: NOTIFIED_STATUSES }, db),
          actorUserId: notification.actorUserId,
          payload: await buildEventPayload(dbEvent, siteUrl, db),
          eventId: dbEvent.id,
        }, db)
        break
      }
    }
  }
  catch (err) {
    console.error(`[Notification] ${notification.type}:`, err)
  }
}
