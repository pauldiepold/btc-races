import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

export const adminChangedMemberRegistration = defineNotificationType({
  type: 'admin_changed_member_registration',
  actor: 'required',
  meta: {
    coachOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload,
  email: {
    component: 'AdminChangedMemberRegistrationEmail',
    subject: p => `Anmeldung geändert: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor?.name,
    }),
  },
  push: (p, ctx) => ({
    title: 'Anmeldung geändert',
    body: `${ctx.actor.name} hat deine Anmeldung für ${eventNameWithPeriod(p)} geändert.`,
    url: p.eventLink,
  }),
})
