import { z } from 'zod'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

export const ladvCanceled = defineNotificationType({
  type: 'ladv_canceled',
  actor: 'required',
  meta: {
    adminOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    disciplines: z.array(z.string()).optional(),
  }),
  email: {
    component: 'LadvCanceledEmail',
    subject: p => `LADV-Abmeldung: ${p.eventName}`,
  },
  push: (p, ctx) => ({
    title: 'LADV-Abmeldung',
    body: `${ctx.actor.name} hat deine Meldung für ${eventNameWithPeriod(p)} zurückgezogen.`,
    url: p.eventLink,
  }),
})
