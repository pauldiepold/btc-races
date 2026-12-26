import type { EventNotificationDecision } from './notifications'
import type { AppDb, EventRow } from './persistence'
import type { EventCoreSnapshot } from '~~/shared/utils/event/diff-event-core-fields'
import { NOTIFIED_STATUSES } from '~~/shared/utils/registration/registration'

export type DispatchContext = {
  dbEvent: EventRow
  eventBefore?: EventCoreSnapshot
  actorUserId?: number
  db: AppDb
  now?: Date
}

export async function dispatchEventNotifications(
  decisions: EventNotificationDecision[],
  ctx: DispatchContext,
): Promise<void> {
  if (decisions.length === 0) return

  const { notify } = await import('~~/server/notifications/service')
  const { buildEventPayload } = await import('~~/server/notifications/payload-helpers')
  const { recipients } = await import('~~/server/notifications/recipients')

  const siteUrl = useRuntimeConfig().public.siteUrl

  for (const decision of decisions) {
    try {
      switch (decision.type) {
        case 'event_changed': {
          if (!ctx.eventBefore) break
          const { notifyEventChanged } = await import('~~/server/notifications/event-changed')
          await notifyEventChanged(ctx.eventBefore, ctx.dbEvent, ctx.actorUserId, ctx.db, ctx.now)
          break
        }

        case 'new_event': {
          if (ctx.actorUserId == null) {
            throw new Error('new_event notification requires actorUserId')
          }
          await notify({
            type: 'new_event',
            recipients: await recipients.allMembers(ctx.db),
            actorUserId: ctx.actorUserId,
            payload: await buildEventPayload(ctx.dbEvent, siteUrl, ctx.db),
            eventId: ctx.dbEvent.id,
          }, ctx.db)
          break
        }

        case 'event_canceled': {
          const eventRecipients = await recipients.registeredFor(
            ctx.dbEvent.id,
            { statuses: NOTIFIED_STATUSES },
            ctx.db,
          )
          if (eventRecipients.length === 0) break
          await notify({
            type: 'event_canceled',
            recipients: eventRecipients,
            actorUserId: ctx.actorUserId,
            payload: {
              ...await buildEventPayload(ctx.dbEvent, siteUrl, ctx.db),
              reason: ctx.dbEvent.cancelReason ?? undefined,
            },
            eventId: ctx.dbEvent.id,
          }, ctx.db)
          break
        }

        case 'event_uncanceled': {
          if (ctx.actorUserId == null) {
            throw new Error('event_uncanceled notification requires actorUserId')
          }
          const eventRecipients = await recipients.registeredFor(
            ctx.dbEvent.id,
            { statuses: NOTIFIED_STATUSES },
            ctx.db,
          )
          if (eventRecipients.length === 0) break
          await notify({
            type: 'event_uncanceled',
            recipients: eventRecipients,
            actorUserId: ctx.actorUserId,
            payload: await buildEventPayload(ctx.dbEvent, siteUrl, ctx.db),
            eventId: ctx.dbEvent.id,
          }, ctx.db)
          break
        }
      }
    }
    catch (err) {
      console.error(`[Notification] ${decision.type}:`, err)
    }
  }
}
