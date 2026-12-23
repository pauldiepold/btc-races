import { z } from 'zod'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

export const registrationConfirmation = defineNotificationType({
  type: 'registration_confirmation',
  actor: 'none',
  meta: {
    label: 'Anmeldebestätigung',
    description: 'Wenn du dich erfolgreich für einen LADV-Wettkampf angemeldet hast.',
    adminOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    disciplines: z.array(z.object({ label: z.string(), ladvPending: z.boolean() })),
  }),
  email: {
    component: 'RegistrationConfirmationEmail',
    subject: p => `Anmeldebestätigung: ${p.eventName}`,
  },
  push: p => ({
    title: 'Anmeldebestätigung',
    body: `Du bist für ${eventNameWithPeriod(p)} angemeldet.`,
    url: p.eventLink,
  }),
})
