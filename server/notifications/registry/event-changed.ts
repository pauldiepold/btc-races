import { z } from 'zod'
import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'
import { getEventTypeLabel } from '~~/shared/utils/registration/registration'

const changeSchema = z.object({
  field: z.enum(['date', 'startTime', 'location']),
  before: z.string().nullable(),
  after: z.string().nullable(),
  label: z.string(),
})

export const eventChanged = defineNotificationType({
  type: 'event_changed',
  actor: 'optional',
  meta: {
    coachOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    changes: z.array(changeSchema),
  }),
  email: {
    component: 'EventChangedEmail',
    subject: p => `Änderung: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor?.name,
      eventType: p.eventType,
      changes: p.changes,
    }),
  },
  push: p => ({
    title: `${getEventTypeLabel(p.eventType)} geändert`,
    body: `${eventNameWithPeriod(p)} wurde geändert.`,
    url: p.eventLink,
  }),
})
