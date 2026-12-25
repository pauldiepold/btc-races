import { describe, expect, it } from 'vitest'
import { buildEventPayload } from '~~/server/notifications/payload-helpers'
import { getNotificationDefinition, NOTIFICATION_TYPES, type AnyNotificationDefinition } from '~~/server/notifications/registry'

const event = {
  id: 1,
  name: 'Trainingslager',
  type: 'ladv' as const,
  date: '2026-05-01',
  endDate: '2026-05-05' as string | null,
  location: null,
  registrationDeadline: '2026-04-20',
}

const actor = { userId: 2, name: 'Alex B.' }
const extras = { athleteName: 'Kim', action: 'registered', disciplines: [], wishDisciplines: [], ladvDisciplines: [], open: [], reported: [], ladvTodosLink: '', changes: [] }

/** Text der Push-Nachricht, wie er aus dem geprüften Payload entsteht. */
function pushBody(type: typeof NOTIFICATION_TYPES[number], endDate: string | null) {
  const definition: AnyNotificationDefinition = getNotificationDefinition(type)
  const payload = definition.payload.parse({ ...buildEventPayload({ ...event, endDate }, 'http://test.local'), ...extras })
  return definition.push(payload, { actor }).body
}

describe('event notifications', () => {
  it('name the period of a multi-day event and the day of any other', () => {
    expect(buildEventPayload(event, '')).toMatchObject({ eventDate: '1.–5. Mai 2026', eventStart: '2026-05-01', registrationDeadline: 'Mo, 20. Apr. 2026' })
    expect(buildEventPayload({ ...event, endDate: null }, '').eventDate).toBe('Fr, 1. Mai 2026')
  })

  // Beiträge und Kommentare gehören nicht zu einem Termin.
  it.each(NOTIFICATION_TYPES.filter(type => !type.startsWith('thread_')))('%s: the push names the period only for several days', (type) => {
    expect(pushBody(type, event.endDate)).toContain('Trainingslager (1.–5. Mai 2026)')
    expect(pushBody(type, null)).toContain('Trainingslager')
    expect(pushBody(type, null)).not.toContain('(')
  })
})
