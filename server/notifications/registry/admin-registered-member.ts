import { z } from 'zod'
import { COACH_ACTIONS, coachActionPushBody, coachActionTitle } from '~~/shared/utils/notification/coach-action'
import { defineNotificationType } from './_define'
import { disciplinesPayload, emailEventProps, eventPayload, quotedEventName } from './_event-payload'

export const adminRegisteredMember = defineNotificationType({
  type: 'admin_registered_member',
  actor: 'required',
  missingActor: 'coach',
  meta: {
    coachOnly: false,
  },
  level: 'personal',
  payload: eventPayload.extend({
    /** Fehlt in Aufträgen von vor #512. */
    coachAction: z.enum(COACH_ACTIONS.admin_registered_member).default('registered'),
    disciplines: disciplinesPayload.optional(),
  }),
  email: {
    component: 'AdminRegisteredMemberEmail',
    subject: p => `${coachActionTitle(p.coachAction)}: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor.name,
      coachAction: p.coachAction,
      disciplines: p.disciplines,
      registrationDeadline: p.registrationDeadline,
    }),
  },
  push: (p, ctx) => ({
    title: coachActionTitle(p.coachAction),
    body: coachActionPushBody(p.coachAction, ctx.actor.name, quotedEventName(p), p.disciplines),
    url: p.eventLink,
  }),
})
