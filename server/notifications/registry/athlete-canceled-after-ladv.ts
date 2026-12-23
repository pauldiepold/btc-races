import { z } from 'zod'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

export const athleteCanceledAfterLadv = defineNotificationType({
  type: 'athlete_canceled_after_ladv',
  actor: 'required',
  meta: {
    label: 'Anmeldung storniert nach LADV-Meldung',
    description: 'Wenn ein Mitglied seine Anmeldung storniert, nachdem der Coach bereits in LADV gemeldet hat.',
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
