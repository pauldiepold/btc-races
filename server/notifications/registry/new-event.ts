import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'
import { getNewEventLabel } from '~~/shared/utils/registration/registration'

export const newEvent = defineNotificationType({
  type: 'new_event',
  actor: 'required',
  meta: {
    coachOnly: false,
  },
  defaults: {
    email: { default: false, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload,
  email: {
    component: 'NewEventEmail',
    subject: p => `${getNewEventLabel(p.eventType)}: ${p.eventName}`,
  },
  push: p => ({
    title: getNewEventLabel(p.eventType),
    body: `${eventNameWithPeriod(p)} wurde veröffentlicht.`,
    url: p.eventLink,
  }),
})
