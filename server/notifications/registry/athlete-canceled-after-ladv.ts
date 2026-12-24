import { z } from 'zod'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

export const athleteCanceledAfterLadv = defineNotificationType({
  type: 'athlete_canceled_after_ladv',
  actor: 'required',
  meta: {
    adminOnly: true,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    disciplines: z.array(z.string()).optional(),
  }),
  email: {
    component: 'AthleteCanceledAfterLadvEmail',
    subject: p => `Stornierung nach LADV-Meldung: ${p.eventName}`,
  },
  push: (p, ctx) => ({
    title: 'LADV-Abmeldung nötig',
    body: `${ctx.actor.name} hat die Anmeldung für ${eventNameWithPeriod(p)} storniert.`,
    url: p.eventLink,
  }),
})
