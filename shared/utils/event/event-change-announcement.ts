import { isEventPast } from './deadlines'
import { diffEventCoreFields, toEventCoreSnapshot, type EventCoreSnapshot } from './diff-event-core-fields'

/**
 * Erfahren die Angemeldeten (`NOTIFIED_STATUSES`) von dieser Änderung? Nur wenn sich Tage, Start
 * oder Ort ändern, und nicht bei einem abgesagten oder danach vergangenen Event. Der Server
 * entscheidet damit über den Versand, das Formular kündigt ihn damit an.
 */
export function isEventChangeAnnounced(
  before: EventCoreSnapshot,
  after: EventCoreSnapshot & { cancelledAt: Date | string | null },
  now: Date = new Date(),
): boolean {
  if (after.cancelledAt || isEventPast(after, now)) return false
  return diffEventCoreFields(toEventCoreSnapshot(before), toEventCoreSnapshot(after)).length > 0
}
