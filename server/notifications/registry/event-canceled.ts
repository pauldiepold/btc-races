import { z } from 'zod'
import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'
import { getEventTypeLabel } from '~~/shared/utils/registration/registration'

export const eventCanceled = defineNotificationType({
  type: 'event_canceled',
  actor: 'optional',
  meta: {
    coachOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: false },
  },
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
    title: `${getEventTypeLabel(p.eventType)} abgesagt`,
    body: `${eventNameWithPeriod(p)} wurde abgesagt.`,
    url: p.eventLink,
  }),
})
