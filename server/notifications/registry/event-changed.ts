import { z } from 'zod'
import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'
import { eventTypeSubject } from '~~/shared/utils/notification/email-texts'
import { eventChangeLines, eventChangesSubject } from '~~/shared/utils/notification/event-changes'

/** Aufträge von vor #512 enthalten zusätzlich ein `label`. */
const changeSchema = z.object({
  field: z.enum(['date', 'startTime', 'location']),
  before: z.string().nullable(),
  after: z.string().nullable(),
})

export const eventChanged = defineNotificationType({
  type: 'event_changed',
  actor: 'optional',
  meta: {
    coachOnly: false,
  },
  level: 'important',
  payload: eventPayload.extend({
    changes: z.array(changeSchema),
  }),
  email: {
    component: 'EventChangedEmail',
    subject: p => `${eventChangesSubject(p.changes) ?? 'Geändert'}: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor?.name,
      eventType: p.eventType,
      changes: p.changes,
    }),
  },
  push: p => ({
    title: `Geändert: ${eventNameWithPeriod(p)}`,
    body: eventChangeLines(p.changes).join('\n') || `${eventTypeSubject(p.eventType)} wurde geändert.`,
    url: p.eventLink,
  }),
})
