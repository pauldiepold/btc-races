import { z } from 'zod'
import { defineNotificationType } from './_define'
import { eventNameWithPeriod, eventPayload } from './_event-payload'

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
    wishDisciplines: z.array(z.string()),
    ladvDisciplines: z.array(z.string()),
  }),
  email: {
    component: 'AthleteChangedAfterLadvEmail',
    subject: p => `Wunschstand geändert: ${p.eventName}`,
  },
  push: (p, ctx) => ({
    title: 'Wunschstand geändert',
    body: `${ctx.actor.name} hat seinen Wunschstand für ${eventNameWithPeriod(p)} geändert.`,
    url: p.eventLink,
  }),
})
