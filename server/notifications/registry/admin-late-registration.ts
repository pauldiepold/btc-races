import { z } from 'zod'
import { defineNotificationType } from './_define'
import { disciplinesPayload, emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

export const adminLateRegistration = defineNotificationType({
  type: 'admin_late_registration',
  actor: 'optional',
  meta: {
    coachOnly: true,
  },
  defaults: {
    email: { default: true, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    eventType: z.literal('ladv'),
    athleteName: z.string(),
    action: z.enum(['registered', 'reactivated']),
    disciplines: disciplinesPayload.optional(),
  }),
  email: {
    component: 'AdminLateRegistrationEmail',
    subject: p => `Späte Anmeldung: ${p.athleteName} – ${p.eventName}`,
    props: p => ({
      ...emailEventProps(p),
      athleteName: p.athleteName,
      action: p.action,
      disciplines: p.disciplines,
      registrationDeadline: p.registrationDeadline,
    }),
  },
  push: p => ({
    title: 'Späte Anmeldung',
    body: p.action === 'reactivated'
      ? `${p.athleteName} hat seine Anmeldung zu ${eventNameWithPeriod(p)} reaktiviert.`
      : `${p.athleteName} hat sich kurzfristig zu ${eventNameWithPeriod(p)} angemeldet.`,
    url: p.eventLink,
  }),
})
