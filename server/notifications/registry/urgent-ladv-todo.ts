import { z } from 'zod'
import { URGENT_LADV_ACTIONS, urgentLadvTodoHeadline, urgentLadvTodoPushBody } from '~~/shared/utils/notification/urgent-ladv-todo'
import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

export const urgentLadvTodo = defineNotificationType({
  type: 'urgent_ladv_todo',
  // Auslöser ist immer die Person im Payload. Dort steht der volle Name, auch wenn es sie nicht mehr gibt.
  actor: 'optional',
  meta: {
    coachOnly: true,
  },
  level: 'important',
  payload: eventPayload.extend({
    /** Steht mitten im Satz: „12. März“ */
    registrationDeadline: z.string(),
    action: z.enum(URGENT_LADV_ACTIONS),
    /** `lines`: was in LADV zu tun ist, „Anmelden: 100 m, Männer“ */
    person: z.object({ name: z.string(), lines: z.array(z.string()) }),
  }),
  email: {
    component: 'UrgentLadvTodoEmail',
    subject: p => `${urgentLadvTodoHeadline(p)}: ${p.eventName}`,
    props: (p, { recipient }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      registrationDeadline: p.registrationDeadline,
      action: p.action,
      person: p.person,
    }),
  },
  push: p => ({
    title: urgentLadvTodoHeadline(p),
    body: urgentLadvTodoPushBody(p, { name: eventNameWithPeriod(p), deadline: p.registrationDeadline }),
    url: p.eventLink,
  }),
})
