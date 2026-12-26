import { z } from 'zod'
import { dailyLadvTodosPush, dailyLadvTodosSubject } from '~~/shared/utils/notification/daily-ladv-todos'
import { defineNotificationType } from './_define'
import { eventPayload, ladvPersonPayload } from './_event-payload'

const eventWithTodos = eventPayload
  .pick({ eventName: true, eventDate: true, eventStart: true, eventLocation: true, eventLink: true })
  .extend({
    registrationDeadline: z.string(),
    people: z.array(ladvPersonPayload),
  })

/** Alle Events in einem Versand, für alle Coaches gleich. */
export const dailyLadvTodos = defineNotificationType({
  type: 'daily_ladv_todos',
  actor: 'none',
  meta: {
    coachOnly: true,
  },
  level: 'casual',
  defaultChannel: 'email',
  payload: z.object({
    /** Nächster Meldeschluss, steht mitten im Satz: „12. März“ */
    nextDeadline: z.string(),
    near: z.array(eventWithTodos).min(1),
    expired: z.array(eventWithTodos),
    laterCount: z.number(),
    ladvTodosLink: z.string(),
  }),
  email: {
    component: 'DailyLadvTodosEmail',
    subject: dailyLadvTodosSubject,
    props: (p, { recipient }) => ({ firstName: recipient.firstName, ...p }),
  },
  push: p => ({ ...dailyLadvTodosPush(p), url: p.ladvTodosLink }),
})
