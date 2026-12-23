import { z } from 'zod'
import { EVENT_TYPES } from '~~/shared/utils/registration'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod } from './_event-name'

export const adminRegisteredMember = defineNotificationType({
  type: 'admin_registered_member',
  actor: 'required',
  meta: {
    label: 'Admin hat mich angemeldet',
    description: 'Wenn ein Admin dich für einen Wettkampf angemeldet hat.',
    adminOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: false },
  },
  payload: z.object({
    eventName: z.string(),
    eventType: z.enum(EVENT_TYPES),
    eventDate: z.string().optional(),
    eventPeriod: z.string().optional(),
    eventLocation: z.string().optional(),
    registrationDeadline: z.string().optional(),
    eventLink: z.string(),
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
