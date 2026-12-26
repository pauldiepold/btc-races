import type { EventCoreSnapshot } from '~~/shared/utils/event/diff-event-core-fields'
import { diffEventCoreFields } from '~~/shared/utils/event/diff-event-core-fields'
import { isEventPast } from '~~/shared/utils/event/deadlines'
import type { EventDays } from '~~/shared/utils/event/event-days'

export type EventNotificationDecision
  = | { type: 'event_changed' }
    | { type: 'new_event' }
    | { type: 'event_canceled' }
    | { type: 'event_uncanceled' }

/**
 * Liefert eine `event_changed`-Decision, wenn sich mindestens ein Core-Field
 * (Datum, letzter Tag, Startzeit, Ort) geändert hat. `opts.silent` unterdrückt jede
 * Notification, auch bei Core-Field-Change.
 */
export function decideChangeNotifications(
  before: EventCoreSnapshot,
  after: EventCoreSnapshot,
  opts: { silent?: boolean } = {},
): EventNotificationDecision[] {
  if (opts.silent) return []
  if (diffEventCoreFields(before, after).length === 0) return []
  return [{ type: 'event_changed' }]
}

/**
 * Liefert eine `new_event`-Decision für einen neu erzeugten Event.
 * Recipients und Payload werden im Dispatcher aufgelöst.
 */
export function decideCreateNotifications(): EventNotificationDecision[] {
  return [{ type: 'new_event' }]
}

/** Absage. Bei einem vergangenen Event erfährt niemand davon, wie bei der Terminänderung (`notifyEventChanged`). */
export function decideCancelNotifications(event: EventDays, now: Date): EventNotificationDecision[] {
  return isEventPast(event, now) ? [] : [{ type: 'event_canceled' }]
}

/** „Findet doch statt“, mit derselben Regel wie die Absage. */
export function decideUncancelNotifications(event: EventDays, now: Date): EventNotificationDecision[] {
  return isEventPast(event, now) ? [] : [{ type: 'event_uncanceled' }]
}
