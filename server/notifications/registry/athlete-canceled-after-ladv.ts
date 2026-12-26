import { defineNotificationType } from './_define'
import { disciplinesPayload, emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

export const athleteCanceledAfterLadv = defineNotificationType({
  type: 'athlete_canceled_after_ladv',
  actor: 'required',
  meta: {
    coachOnly: true,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    disciplines: disciplinesPayload.optional(),
  }),
  email: {
    component: 'AthleteCanceledAfterLadvEmail',
    subject: p => `Stornierung nach LADV-Meldung: ${p.eventName}`,
    props: (p, { actor }) => ({
      ...emailEventProps(p),
      actorName: actor?.name ?? 'Ein Mitglied',
      disciplines: p.disciplines,
    }),
  },
  push: (p, ctx) => ({
    title: 'LADV-Abmeldung nötig',
    body: `${ctx.actor.name} hat die Anmeldung für ${eventNameWithPeriod(p)} storniert.`,
    url: p.eventLink,
  }),
})
