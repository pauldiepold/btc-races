import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

export const reminderDeadlineAthlete = defineNotificationType({
  type: 'reminder_deadline_athlete',
  actor: 'none',
  meta: {
    coachOnly: false,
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
