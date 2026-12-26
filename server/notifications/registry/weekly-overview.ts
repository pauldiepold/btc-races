import { z } from 'zod'
import { overviewEventsFor, weeklyOverviewSubject } from '~~/shared/utils/notification/weekly-overview'
import { defineNotificationType } from './_define'
import { eventPayload } from './_event-payload'

/** Alle neuen Events in einem Versand. Welche davon in der E-Mail stehen, entscheidet `overviewEventsFor` je Empfänger. */
export const weeklyOverview = defineNotificationType({
  type: 'weekly_overview',
  actor: 'none',
  meta: {
    coachOnly: false,
  },
  level: 'casual',
  preselected: true,
  payload: z.object({
    /** Zeitraum, in dem die Events angelegt wurden, ohne `to` selbst. Dort beginnt die nächste Übersicht. */
    period: z.object({ from: z.iso.datetime(), to: z.iso.datetime() }),
    events: z.array(eventPayload
      .pick({ eventName: true, eventType: true, eventDate: true, eventStart: true, eventLocation: true, registrationDeadline: true, eventLink: true })
      .extend({ createdBy: z.number().nullable() })),
    eventsLink: z.string(),
  }),
  email: {
    component: 'WeeklyOverviewEmail',
    subject: (p, { recipient }) => weeklyOverviewSubject(overviewEventsFor(p.events, recipient).map(event => event.eventName)),
    props: (p, { recipient }) => ({
      firstName: recipient.firstName,
      events: overviewEventsFor(p.events, recipient),
      eventsLink: p.eventsLink,
    }),
  },
})
