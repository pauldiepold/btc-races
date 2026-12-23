import { z } from 'zod'
import { EVENT_TYPES } from '~~/shared/utils/registration'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod } from './_event-name'

export const reminderEvent = defineNotificationType({
  type: 'reminder_event',
  actor: 'none',
  meta: {
    label: 'Event-Erinnerung',
    description: '2 Tage vor Beginn eines Events, für das du angemeldet bist.',
    adminOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: z.object({
    eventName: z.string(),
    eventType: z.enum(EVENT_TYPES),
    eventDate: z.string().optional(),
    eventPeriod: z.string().optional(),
    eventLocation: z.string().optional(),
    registrationDeadline: z.string().optional(),
    eventLink: z.string(),
  }),
  email: {
    component: 'ReminderEventEmail',
    subject: p => `Erinnerung: ${p.eventName}`,
  },
  push: p => ({
    title: 'Erinnerung',
    body: `${eventNameWithPeriod(p)} findet bald statt.`,
    url: p.eventLink,
  }),
})
