import { z } from 'zod'
import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

const peopleSchema = z.array(z.object({ name: z.string(), lines: z.array(z.string()) }))

export const reminderDeadlineAdmin = defineNotificationType({
  type: 'reminder_deadline_admin',
  actor: 'none',
  meta: {
    coachOnly: true,
  },
  defaults: {
    email: { default: true, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    registrationDeadline: z.string(),
    /** Die drei fehlen in Aufträgen von vor #449. */
    open: peopleSchema.optional(),
    reported: peopleSchema.optional(),
    ladvTodosLink: z.string().optional(),
  }),
  email: {
    component: 'ReminderDeadlineAdminEmail',
    subject: p => `Coach-Erinnerung Meldeschluss: ${p.eventName}`,
    props: p => ({
      ...emailEventProps(p),
      open: p.open,
      reported: p.reported,
      ladvTodosLink: p.ladvTodosLink,
      registrationDeadline: p.registrationDeadline,
    }),
  },
  push: p => ({
    title: 'Coach-Erinnerung',
    body: `Meldeschluss für ${eventNameWithPeriod(p)} steht bevor.`,
    url: p.eventLink,
  }),
})
