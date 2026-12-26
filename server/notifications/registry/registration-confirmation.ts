import { defineNotificationType } from './_define'
import { disciplinesPayload, emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

export const registrationConfirmation = defineNotificationType({
  type: 'registration_confirmation',
  actor: 'none',
  meta: {
    coachOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    /** Fehlt in Aufträgen von vor Mai 2026. */
    disciplines: disciplinesPayload.default([]),
  }),
  email: {
    component: 'RegistrationConfirmationEmail',
    subject: p => `Anmeldebestätigung: ${p.eventName}`,
    props: (p, { recipient }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      disciplines: p.disciplines,
      registrationDeadline: p.registrationDeadline,
    }),
  },
  push: p => ({
    title: 'Anmeldebestätigung',
    body: `Du bist für ${eventNameWithPeriod(p)} angemeldet.`,
    url: p.eventLink,
  }),
})
