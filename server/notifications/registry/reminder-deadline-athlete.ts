import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

export const reminderDeadlineAthlete = defineNotificationType({
  type: 'reminder_deadline_athlete',
  actor: 'none',
  meta: {
    label: 'Erinnerung: Meldefrist',
    description: '5 Tage vor Ablauf der Meldefrist für Events, für die du angemeldet bist.',
    adminOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload,
  email: {
    component: 'ReminderDeadlineAthleteEmail',
    subject: p => `Meldeschluss: ${p.eventName}`,
  },
  push: p => ({
    title: 'Meldeschluss',
    body: `Meldeschluss für ${eventNameWithPeriod(p)} steht bevor.`,
    url: p.eventLink,
  }),
})
