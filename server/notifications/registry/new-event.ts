import { defineNotificationType } from './_define'
import { emailEventProps, eventNameWithPeriod, eventPayload } from './_event-payload'
import { getNewEventLabel } from '~~/shared/utils/registration/registration'

export const newEvent = defineNotificationType({
  type: 'new_event',
  actor: 'required',
  meta: {
    coachOnly: false,
  },
  defaults: {
    email: { default: false, mandatory: false },
    push: { default: true, mandatory: false },
  },
  payload: eventPayload,
  email: {
    component: 'NewEventEmail',
    subject: p => `${getNewEventLabel(p.eventType)}: ${p.eventName}`,
    props: (p, { recipient, actor }) => ({
      ...emailEventProps(p),
      firstName: recipient.firstName,
      adminName: actor?.name,
      eventType: p.eventType,
      registrationDeadline: p.registrationDeadline,
    }),
  },
  push: p => ({
    title: getNewEventLabel(p.eventType),
    body: `${eventNameWithPeriod(p)} wurde veröffentlicht.`,
    url: p.eventLink,
  }),
})
