import { defineNotificationType } from './_define'
import { emailEventProps, eventPayload } from './_event-payload'

export const reminderEvent = defineNotificationType({
  type: 'reminder_event',
  actor: 'none',
  meta: {
    coachOnly: false,
  },
  level: 'personal',
  payload: eventPayload,
  email: {
    component: 'ReminderEventEmail',
    subject: p => `Erinnerung: ${p.eventName}`,
    props: (p, { recipient }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      disciplines: recipient.disciplines,
    }),
  },
  push: p => ({
    title: `Bald geht’s los: ${p.eventName}`,
    body: [p.eventDate, p.eventLocation].filter(Boolean).join(' · '),
    url: p.eventLink,
  }),
})
