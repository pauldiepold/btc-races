import { z } from 'zod'
import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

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
  payload: eventPayload.extend({
    registrationDeadline: z.string(),
  }),
  email: {
    component: 'ReminderDeadlineAthleteEmail',
    subject: p => `Meldeschluss: ${p.eventName}`,
    props: (p, { recipient }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      disciplines: recipient.disciplines,
      registrationDeadline: p.registrationDeadline,
    }),
  },
  push: p => ({
    title: 'Meldeschluss',
    body: `Meldeschluss für ${eventNameWithPeriod(p)} steht bevor.`,
    url: p.eventLink,
  }),
})
