import { z } from 'zod'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

const participantSchema = z.object({
  name: z.string(),
  disciplines: z.array(z.string()).optional(),
})

export const reminderDeadlineAdmin = defineNotificationType({
  type: 'reminder_deadline_admin',
  actor: 'none',
  meta: {
    label: 'Admin: Meldefrist-Erinnerung',
    description: '3 Tage vor Ablauf der Meldefrist für alle aktiven Events.',
    adminOnly: true,
  },
  defaults: {
    email: { default: true, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    participants: z.array(participantSchema),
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
