import { defineNotificationType } from './_define'
import { disciplinesPayload, emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

export const adminRegisteredMember = defineNotificationType({
  type: 'admin_registered_member',
  actor: 'required',
  meta: {
    coachOnly: false,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    disciplines: disciplinesPayload.optional(),
  }),
  email: {
    component: 'AdminRegisteredMemberEmail',
    subject: p => `Anmeldung: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor?.name,
      disciplines: p.disciplines,
      registrationDeadline: p.registrationDeadline,
    }),
  },
  push: (p, ctx) => ({
    title: 'Anmeldung',
    body: `${ctx.actor.name} hat dich für ${eventNameWithPeriod(p)} angemeldet.`,
    url: p.eventLink,
  }),
})
