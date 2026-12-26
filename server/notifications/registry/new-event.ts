import type { NewEventNotificationType } from '~~/shared/types/notifications'
import { getNewEventLabel } from '~~/shared/utils/registration/registration'
import { defineNotificationType } from './_define'
import { eventDateAndPlace, eventPayload } from './_event-payload'

/** Nur als Push: Einzelmails zu neuen Events gibt es nicht, per E-Mail kommen sie in der Wochenübersicht. */
const defineNewEvent = <T extends NewEventNotificationType>(type: T) => defineNotificationType({
  type,
  actor: 'required',
  missingActor: 'coach',
  meta: {
    coachOnly: false,
  },
  level: 'casual',
  previousType: 'new_event',
  weeklyEmail: true,
  payload: eventPayload,
  push: p => ({
    title: `${getNewEventLabel(p.eventType)}: ${p.eventName}`,
    body: [eventDateAndPlace(p), p.registrationDeadline && `Meldeschluss: ${p.registrationDeadline}`].filter(Boolean).join('\n') || 'Noch ohne Termin.',
    url: p.eventLink,
  }),
})

export const newCompetition = defineNewEvent('new_competition')
export const newTraining = defineNewEvent('new_training')
export const newSocial = defineNewEvent('new_social')
