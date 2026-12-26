import { z } from 'zod'
import { COACH_ACTIONS, coachActionPushBody, coachActionTitle } from '~~/shared/utils/notification/coach-action'
import { defineNotificationType } from './_define'
import { emailEventProps, eventPayload, quotedEventName } from './_event-payload'

export const adminChangedMemberRegistration = defineNotificationType({
  type: 'admin_changed_member_registration',
  actor: 'required',
  missingActor: 'coach',
  meta: {
    coachOnly: false,
  },
  level: 'personal',
  payload: eventPayload.extend({
    /** Fehlt in Aufträgen von vor #512, dann sagt die Nachricht nur, dass sich etwas geändert hat. */
    coachAction: z.enum([...COACH_ACTIONS.admin_changed_member_registration, 'changed']).default('changed'),
  }),
  email: {
    component: 'AdminChangedMemberRegistrationEmail',
    subject: p => `${coachActionTitle(p.coachAction)}: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor.name,
      coachAction: p.coachAction,
    }),
  },
  push: (p, ctx) => ({
    title: coachActionTitle(p.coachAction),
    body: coachActionPushBody(p.coachAction, ctx.actor.name, quotedEventName(p)),
    url: p.eventLink,
  }),
})
