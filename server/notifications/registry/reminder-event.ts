import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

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
  payload: eventPayload,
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
