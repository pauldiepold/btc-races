import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'
import { getEventTypeLabel } from '~~/shared/utils/registration/registration'

export const eventUncanceled = defineNotificationType({
  type: 'event_uncanceled',
  actor: 'required',
  missingActor: 'coach',
  meta: {
    coachOnly: false,
  },
  level: 'important',
  payload: eventPayload,
  email: {
    component: 'EventUncanceledEmail',
    subject: p => `Findet doch statt: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor.name,
      eventType: p.eventType,
    }),
  },
  push: p => ({
    title: `${getEventTypeLabel(p.eventType)} reaktiviert`,
    body: `${eventNameWithPeriod(p)} findet doch statt.`,
    url: p.eventLink,
  }),
})
