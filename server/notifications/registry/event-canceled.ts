import { z } from 'zod'
import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'
import { eventTypeSubject } from '~~/shared/utils/notification/email-texts'

export const eventCanceled = defineNotificationType({
  type: 'event_canceled',
  actor: 'optional',
  meta: {
    coachOnly: false,
  },
  level: 'important',
  payload: eventPayload.extend({
    reason: z.string().optional(),
  }),
  email: {
    component: 'EventCanceledEmail',
    subject: p => `Abgesagt: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor?.name,
      eventType: p.eventType,
      reason: p.reason,
    }),
  },
  push: p => ({
    title: `Abgesagt: ${eventNameWithPeriod(p)}`,
    body: [`${eventTypeSubject(p.eventType)} findet nicht statt.`, p.reason && `Grund: ${p.reason}`].filter(Boolean).join(' '),
    url: p.eventLink,
  }),
})
