import { defineNotificationType } from './_define'
import { disciplinesPayload, emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

export const ladvRegistered = defineNotificationType({
  type: 'ladv_registered',
  actor: 'required',
  missingActor: 'coach',
  meta: {
    coachOnly: false,
  },
  level: 'personal',
  payload: eventPayload.extend({
    disciplines: disciplinesPayload,
  }),
  email: {
    component: 'LadvRegisteredEmail',
    subject: p => `LADV-Meldung: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor.name,
      disciplines: p.disciplines,
    }),
  },
  push: (p, ctx) => ({
    title: 'LADV-Meldung',
    body: `${ctx.actor.name} hat dich für ${eventNameWithPeriod(p)} gemeldet.`,
    url: p.eventLink,
  }),
})
