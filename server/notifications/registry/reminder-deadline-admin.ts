import { z } from 'zod'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

const peopleSchema = z.array(z.object({ name: z.string(), lines: z.array(z.string()) }))

export const reminderDeadlineAdmin = defineNotificationType({
  type: 'reminder_deadline_admin',
  actor: 'none',
  meta: {
    adminOnly: true,
  },
  defaults: {
    email: { default: true, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    open: peopleSchema,
    reported: peopleSchema,
    ladvTodosLink: z.string(),
  }),
  email: {
    component: 'ReminderDeadlineAdminEmail',
    subject: p => `Admin-Erinnerung Meldeschluss: ${p.eventName}`,
  },
  push: p => ({
    title: 'Admin-Erinnerung',
    body: `Meldeschluss für ${eventNameWithPeriod(p)} steht bevor.`,
    url: p.eventLink,
  }),
})
