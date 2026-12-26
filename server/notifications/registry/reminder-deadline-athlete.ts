import { z } from 'zod'
import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'
import { cancelInTimeText, NOTHING_TO_DO_TEXT } from '~~/shared/utils/notification/email-texts'

export const reminderDeadlineAthlete = defineNotificationType({
  type: 'reminder_deadline_athlete',
  actor: 'none',
  meta: {
    coachOnly: false,
  },
  level: 'important',
  payload: eventPayload.extend({
    /** „12. März“. In Aufträgen von vor #506 „Do, 12. März 2026“. */
    registrationDeadline: z.string(),
  }),
  email: {
    component: 'ReminderDeadlineAthleteEmail',
    subject: p => `Läufst du wirklich? Meldeschluss ${p.registrationDeadline}: ${p.eventName}`,
    props: (p, { recipient }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      disciplines: recipient.disciplines,
      registrationDeadline: p.registrationDeadline,
    }),
  },
  push: p => ({
    title: `Läufst du wirklich? ${eventNameWithPeriod(p)}`,
    body: `${cancelInTimeText(p.registrationDeadline)} ${NOTHING_TO_DO_TEXT}`,
    url: p.eventLink,
  }),
})
