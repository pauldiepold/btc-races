import { defineNotificationType } from './_define'
import { emailEventProps, eventDateAndPlace, eventPayload } from './_event-payload'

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
    subject: p => `Bald geht’s los: ${p.eventName}${p.eventDate ? ` (${p.eventDate})` : ''}`,
    props: (p, { recipient }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      disciplines: recipient.disciplines,
    }),
  },
  push: p => ({
    title: `Bald geht’s los: ${p.eventName}`,
    body: eventDateAndPlace(p) || 'Hier sind die Infos zu deinem Wettkampf.',
    url: p.eventLink,
  }),
})
