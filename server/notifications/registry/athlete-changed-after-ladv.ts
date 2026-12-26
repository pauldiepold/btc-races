import { defineNotificationType } from './_define'
import { disciplinesPayload, emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

export const athleteChangedAfterLadv = defineNotificationType({
  type: 'athlete_changed_after_ladv',
  actor: 'required',
  meta: {
    coachOnly: true,
  },
  defaults: {
    email: { default: true, mandatory: true },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload.extend({
    /** Beide fehlen in Aufträgen von vor Mai 2026. */
    wishDisciplines: disciplinesPayload.default([]),
    ladvDisciplines: disciplinesPayload.default([]),
  }),
  email: {
    component: 'AthleteChangedAfterLadvEmail',
    subject: p => `Wunschstand geändert: ${p.eventName}`,
    props: (p, { actor }) => ({
      ...emailEventProps(p),
      actorName: actor?.name ?? 'Ein Mitglied',
      wishDisciplines: p.wishDisciplines,
      ladvDisciplines: p.ladvDisciplines,
    }),
  },
  push: (p, ctx) => ({
    title: 'Wunschstand geändert',
    body: `${ctx.actor.name} hat seinen Wunschstand für ${eventNameWithPeriod(p)} geändert.`,
    url: p.eventLink,
  }),
})
