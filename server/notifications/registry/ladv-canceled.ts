import { defineNotificationType } from './_define'
import { disciplinesPayload, emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

export const ladvCanceled = defineNotificationType({
  type: 'ladv_canceled',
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
    component: 'LadvCanceledEmail',
    subject: p => `LADV-Abmeldung: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor?.name,
      disciplines: p.disciplines,
    }),
  },
  push: (p, ctx) => ({
    title: 'LADV-Abmeldung',
    body: `${ctx.actor.name} hat deine Meldung für ${eventNameWithPeriod(p)} zurückgezogen.`,
    url: p.eventLink,
  }),
})
