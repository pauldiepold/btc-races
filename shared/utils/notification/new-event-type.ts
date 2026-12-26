import type { NewEventNotificationType } from '~~/shared/types/notifications'
import type { EventCategory } from '../registration/registration'

/** Die Art „Neues Event“ zu einer Event-Art, etwa `new_competition`. */
export function newEventTypeOf(category: EventCategory): NewEventNotificationType {
  return `new_${category}`
}
