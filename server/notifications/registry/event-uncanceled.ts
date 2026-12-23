import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'
import { getEventTypeLabel } from '~~/shared/utils/registration'

export const eventUncanceled = defineNotificationType({
  type: 'event_uncanceled',
  actor: 'required',
  meta: {
    label: 'Event reaktiviert',
    description: 'Wenn ein abgesagtes Event doch stattfindet und du angemeldet bist.',
    adminOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload,
  email: {
    component: 'EventUncanceledEmail',
    subject: p => `Findet doch statt: ${p.eventName}`,
  },
  push: p => ({
    title: `${getEventTypeLabel(p.eventType)} reaktiviert`,
    body: `${eventNameWithPeriod(p)} findet doch statt.`,
    url: p.eventLink,
  }),
})
