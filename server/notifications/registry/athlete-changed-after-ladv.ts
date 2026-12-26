import { defineNotificationType } from './_define'
import { disciplinesPayload, emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'

export const athleteChangedAfterLadv = defineNotificationType({
  type: 'athlete_changed_after_ladv',
  actor: 'required',
  missingActor: 'member',
  meta: {
    coachOnly: true,
  },
  level: 'important',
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
      actorName: actor.name,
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
