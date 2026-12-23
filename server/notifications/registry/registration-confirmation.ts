import { z } from 'zod'
import { EVENT_TYPES } from '~~/shared/utils/registration'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod } from './_event-name'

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
  payload: z.object({
    eventName: z.string(),
    eventType: z.enum(EVENT_TYPES),
    eventDate: z.string().optional(),
    eventPeriod: z.string().optional(),
    eventLocation: z.string().optional(),
    registrationDeadline: z.string().optional(),
    eventLink: z.string(),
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
