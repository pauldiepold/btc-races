import { z } from 'zod'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

export const adminRegisteredMember = defineNotificationType({
  type: 'admin_registered_member',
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
    component: 'AdminRegisteredMemberEmail',
    subject: p => `Anmeldung: ${p.eventName}`,
  },
  push: (p, ctx) => ({
    title: 'Anmeldung',
    body: `${ctx.actor.name} hat dich für ${eventNameWithPeriod(p)} angemeldet.`,
    url: p.eventLink,
  }),
})
