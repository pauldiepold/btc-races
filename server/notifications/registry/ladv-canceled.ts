import { z } from 'zod'
import { COACH_ACTIONS, coachActionPushBody, coachActionTitle } from '~~/shared/utils/notification/coach-action'
import { defineNotificationType } from './_define'
import { disciplinesPayload, emailEventProps, eventPayload, quotedEventName } from './_event-payload'

export const ladvCanceled = defineNotificationType({
  type: 'ladv_canceled',
  actor: 'required',
  missingActor: 'coach',
  meta: {
    coachOnly: false,
  },
  level: 'personal',
  payload: eventPayload.extend({
    /** Hat der Coach in einem Zug auch abgemeldet? Fehlt in Aufträgen von vor #512. */
    coachAction: z.enum(COACH_ACTIONS.ladv_canceled).default('withdrawn'),
    disciplines: disciplinesPayload.optional(),
  }),
  email: {
    component: 'LadvCanceledEmail',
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
    body: coachActionPushBody(p.coachAction, ctx.actor.name, quotedEventName(p)),
    url: p.eventLink,
  }),
})
