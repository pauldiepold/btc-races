import { defineNotificationType } from './_define'
import { emailEventProps, eventDateAndPlace, eventPayload } from './_event-payload'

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
    title: `Findet doch statt: ${p.eventName}`,
    body: eventDateAndPlace(p) || 'Die Absage wurde zurückgenommen.',
    url: p.eventLink,
  }),
})
