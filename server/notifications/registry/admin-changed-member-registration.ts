import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

export const adminChangedMemberRegistration = defineNotificationType({
  type: 'admin_changed_member_registration',
  actor: 'required',
  meta: {
    label: 'Admin hat meine Anmeldung geändert',
    description: 'Wenn ein Admin deine bestehende Anmeldung geändert hat.',
    adminOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload,
  email: {
    component: 'AdminChangedMemberRegistrationEmail',
    subject: p => `Anmeldung geändert: ${p.eventName}`,
  },
  push: (p, ctx) => ({
    title: 'Anmeldung geändert',
    body: `${ctx.actor.name} hat deine Anmeldung für ${eventNameWithPeriod(p)} geändert.`,
    url: p.eventLink,
  }),
})
