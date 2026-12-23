import { z } from 'zod'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

export const ladvRegistered = defineNotificationType({
  type: 'ladv_registered',
  actor: 'required',
  meta: {
    label: 'LADV-Meldung bestätigt',
    description: 'Wenn der Coach dich für einen Wettkampf in LADV gemeldet hat.',
    adminOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    disciplines: z.array(z.string()),
  }),
  email: {
    component: 'LadvRegisteredEmail',
    subject: p => `LADV-Meldung: ${p.eventName}`,
  },
  push: (p, ctx) => ({
    title: 'LADV-Meldung',
    body: `${ctx.actor.name} hat dich für ${eventNameWithPeriod(p)} gemeldet.`,
    url: p.eventLink,
  }),
})
