import { z } from 'zod'
import { coachActionPushBody, coachActionTitle } from '~~/shared/utils/notification/coach-action'
import { defineNotificationType } from './_define'
import { disciplinesPayload, emailEventProps, eventPayload, quotedEventName } from './_event-payload'

export const ladvRegistered = defineNotificationType({
  type: 'ladv_registered',
  actor: 'required',
  missingActor: 'coach',
  meta: {
    coachOnly: false,
  },
  level: 'personal',
  payload: eventPayload.extend({
    /** Hat der Coach in einem Zug auch angemeldet? Fehlt in Aufträgen von vor #512. */
    coachAction: z.enum(['reported', 'registered_and_reported']).default('reported'),
    disciplines: disciplinesPayload,
  }),
  email: {
    component: 'LadvRegisteredEmail',
    subject: p => `${coachActionTitle(p.coachAction)}: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor.name,
      coachAction: p.coachAction,
      disciplines: p.disciplines,
    }),
  },
  push: (p, ctx) => ({
    title: coachActionTitle(p.coachAction),
    body: coachActionPushBody(p.coachAction, ctx.actor.name, quotedEventName(p), p.disciplines),
    url: p.eventLink,
  }),
})
