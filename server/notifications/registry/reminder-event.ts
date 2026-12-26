import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

export const reminderEvent = defineNotificationType({
  type: 'reminder_event',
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
    component: 'ReminderEventEmail',
    subject: p => `Erinnerung: ${p.eventName}`,
    props: (p, { recipient }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      disciplines: recipient.disciplines,
    }),
  },
  push: p => ({
    title: 'Erinnerung',
    body: `${eventNameWithPeriod(p)} findet bald statt.`,
    url: p.eventLink,
  }),
})
