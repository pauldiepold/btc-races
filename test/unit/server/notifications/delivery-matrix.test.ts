import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyEventPatch, cancelEvent, createManualEvent, uncancelEvent } from '~~/server/events'
import { sendMorningNotifications } from '~~/server/notifications/morning-run'
import { processQueue } from '~~/server/notifications/process'
import type { NotifyDb } from '~~/server/notifications/service'
import { sendWeeklyOverview } from '~~/server/notifications/weekly-overview'
import { connectDevice } from '~~/server/push/subscriptions'
import { changeRegistrationStatus, changeWishDisciplines, registerMember, saveCoachView } from '~~/server/registration'
import { createComment, createThread, ensureEventThread } from '~~/server/threads'
import type { NotificationType } from '~~/shared/types/notifications'
import * as events from '../../../helpers/event-actors'
import * as registrations from '../../../helpers/registration-actors'
import { seedUser, type UserValues } from '../../../helpers/seed-user'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import * as threads from '../../../helpers/thread-actors'

/**
 * Wer bekommt was worüber, vom Auslöser bis zur Zustellung (Spec #498). Alle sind für das Event
 * angemeldet, waren schon eingeloggt, haben nichts eingestellt und außer „ohne Push“ ein Gerät.
 * „selbst“ löst aus und ist Coach und Vorstand. Bei Erinnerungen, täglichen Todos und
 * Wochenübersicht löst niemand aus, „selbst“ zählt dort wie jeder Coach.
 */
const EXPECTED = `
  Art                               | mit Push | ohne Push | Coach  | Vorstand | Superuser | inaktiv | selbst
  thread_announcement               | beides   | E-Mail    | beides | beides   | beides    | -       | -
  event_canceled                    | beides   | E-Mail    | beides | beides   | beides    | -       | -
  event_uncanceled                  | beides   | E-Mail    | beides | beides   | beides    | -       | -
  event_changed                     | beides   | E-Mail    | beides | beides   | beides    | -       | -
  reminder_deadline_athlete         | beides   | E-Mail    | beides | beides   | beides    | -       | beides
  urgent_ladv_todo                  | -        | -         | beides | -        | -         | -       | -
  admin_registered_member           | Push     | E-Mail    | Push   | Push     | Push      | -       | -
  admin_changed_member_registration | Push     | E-Mail    | Push   | Push     | Push      | -       | -
  ladv_registered                   | Push     | E-Mail    | Push   | Push     | Push      | -       | -
  ladv_canceled                     | Push     | E-Mail    | Push   | Push     | Push      | -       | -
  reminder_event                    | Push     | E-Mail    | Push   | Push     | Push      | -       | Push
  thread_new_comment                | Push     | -         | Push   | Push     | Push      | -       | -
  new_competition                   | Push     | -         | Push   | Push     | Push      | -       | -
  new_training                      | Push     | -         | Push   | Push     | Push      | -       | -
  new_social                        | Push     | -         | Push   | Push     | Push      | -       | -
  weekly_overview                   | -        | E-Mail    | -      | -        | -         | -       | -
  daily_ladv_todos                  | -        | -         | E-Mail | -        | -         | -       | E-Mail
`
const [[, ...PEOPLE], ...ROWS] = EXPECTED.trim().split('\n').map(line => line.split('|').map(cell => cell.trim())) as [string[], ...string[][]]

const ROLES: Record<string, UserValues> = {
  Coach: { rolesOverride: ['coach'] },
  Vorstand: { rolesOverride: ['board'] },
  // Superuser wird man nur über diese Adresse.
  Superuser: { email: 'paul@diepold.de' },
  inaktiv: { rolesOverride: ['coach'] },
  selbst: { rolesOverride: ['coach', 'board'] },
}

const NOW = new Date('2026-05-10T07:15:00Z')
const SPRINT = [{ discipline: 'L100', ageClass: 'M' }]
const siteUrl = 'http://test.local'

let testDb: TestDb
let db: NotifyDb
let ids: Record<string, number>
let self: number

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  testDb = await createTestDb()
  db = testDb.db
  ids = {}
  for (const person of PEOPLE) {
    const userId = await seedUser(testDb, { hasLadvStartpass: 1, lastLoginAt: new Date('2026-05-01T10:00:00Z'), ...ROLES[person] })
    if (person !== 'ohne Push') {
      await connectDevice(db, userId, { endpoint: `https://push.test/${userId}`, keys: { auth: 'a', p256dh: 'p' }, deviceHint: 'Android' })
    }
    ids[person] = userId
  }
  self = ids.selbst!
})

afterEach(async () => {
  vi.useRealTimers()
  await testDb.cleanup()
})

/** LADV-Wettkampf, gestern angelegt, noch ohne LADV-Meldung. Termin und Meldeschluss sind weit weg. */
async function seedEvent(values: Partial<typeof testDb.schema.events.$inferInsert> = {}) {
  const [event] = await testDb.db.insert(testDb.schema.events)
    .values({ type: 'ladv', name: 'Sportfest', date: '2026-06-20', registrationDeadline: '2026-06-10', createdBy: self, createdAt: new Date('2026-05-09T10:00:00Z'), ...values })
    .returning()
  return event!.id
}

/** Wie `seedEvent`, alle sind angemeldet. */
async function seedFullEvent(values: Parameters<typeof seedEvent>[0] = {}, ladvDisciplines: typeof SPRINT | null = null) {
  const eventId = await seedEvent(values)
  const rows = await testDb.db.insert(testDb.schema.registrations)
    .values(Object.values(ids).map(userId => ({ eventId, userId, status: 'registered' as const, wishDisciplines: SPRINT, ladvDisciplines })))
    .returning()
  return { eventId, registrations: rows, own: rows.find(({ userId }) => userId === self)! }
}

const asCoach = () => registrations.adminActor(self)
const morning = () => sendMorningNotifications(db, { now: NOW, siteUrl })
const create = (type: 'competition' | 'training' | 'social') =>
  createManualEvent({ type, name: 'Neu', date: '2026-06-20' }, events.selfActor(self), { db })

/** Was ein Coach mit einem Mitglied macht, macht er hier mit allen, auch mit sich selbst. */
const TRIGGERS: Record<NotificationType, () => Promise<unknown>> = {
  thread_announcement: () => createThread({ roomSlug: 'announcements', title: 'Wichtig', body: 'Text' }, threads.boardActor(self), { db }),
  event_canceled: async () => cancelEvent((await seedFullEvent()).eventId, events.selfActor(self), { db }),
  event_uncanceled: async () => uncancelEvent((await seedFullEvent({ cancelledAt: NOW })).eventId, events.selfActor(self), { db }),
  event_changed: async () => applyEventPatch((await seedFullEvent()).eventId, { startTime: '18:30' }, events.selfActor(self), { db }),
  reminder_deadline_athlete: async () => {
    await seedFullEvent({ registrationDeadline: '2026-05-17' })
    await morning()
  },
  urgent_ladv_todo: async () => {
    const { own } = await seedFullEvent({ registrationDeadline: '2026-05-13' })
    await changeWishDisciplines({ registrationId: own.id, disciplines: [{ discipline: 'L800', ageClass: 'M' }] }, registrations.selfActor(self), { db })
  },
  admin_registered_member: async () => {
    const eventId = await seedEvent()
    for (const userId of Object.values(ids)) await registerMember({ eventId, userId, wishDisciplines: SPRINT }, asCoach(), { db })
  },
  admin_changed_member_registration: async () => {
    for (const { id } of (await seedFullEvent()).registrations) await changeRegistrationStatus({ registrationId: id, newStatus: 'canceled' }, asCoach(), { db })
  },
  ladv_registered: async () => {
    for (const { id } of (await seedFullEvent()).registrations) await saveCoachView({ registrationId: id, status: 'registered', disciplines: SPRINT }, asCoach(), { db })
  },
  ladv_canceled: async () => {
    for (const { id } of (await seedFullEvent({}, SPRINT)).registrations) await saveCoachView({ registrationId: id, status: 'canceled' }, asCoach(), { db })
  },
  reminder_event: async () => {
    await seedFullEvent({ date: '2026-05-12', registrationDeadline: null })
    await morning()
  },
  thread_new_comment: async () => {
    const { id: threadId } = await ensureEventThread({ eventId: (await seedFullEvent()).eventId }, { db })
    await createComment({ threadId, body: 'Wer fährt mit?' }, threads.selfActor(self), { db })
  },
  new_competition: () => create('competition'),
  new_training: () => create('training'),
  new_social: () => create('social'),
  weekly_overview: async () => {
    await seedEvent()
    await sendWeeklyOverview(db, { now: NOW, siteUrl })
  },
  daily_ladv_todos: async () => {
    await seedFullEvent({ registrationDeadline: '2026-05-15' })
    await morning()
  },
}

/** Leert die Queue und nennt je Person die Kanäle, dazu alle Arten, die dabei rausgingen. */
async function deliver() {
  const sent: { type: NotificationType, channel: string, userId: number }[] = []
  await processQueue(db, { sendDelivery: async ({ type, channel, recipient }) => void sent.push({ type, channel, userId: recipient.userId }) })
  const channelsOf = (person: string) => {
    const channels = sent.filter(({ userId }) => userId === ids[person]).map(({ channel }) => channel === 'push' ? 'Push' : 'E-Mail')
    return channels.length === 2 && new Set(channels).size === 2 ? 'beides' : channels.join('+') || '-'
  }
  return { types: [...new Set(sent.map(({ type }) => type))], channels: Object.fromEntries(PEOPLE.map(person => [person, channelsOf(person)])) }
}

describe('who gets what on which channel', () => {
  it('is listed for every type', () => {
    expect(ROWS.map(([type]) => type).sort()).toEqual(Object.keys(TRIGGERS).sort())
  })

  it.each(ROWS.map(([type, ...channels]) => [type as NotificationType, channels] as const))('%s', async (type, channels) => {
    await TRIGGERS[type]()
    // Erst jetzt inaktiv: Ein Coach kann niemanden anmelden, der es schon ist.
    await testDb.db.update(testDb.schema.users).set({ membershipStatus: 'inactive' }).where(eq(testDb.schema.users.id, ids.inaktiv!))

    expect(await deliver()).toEqual({
      types: [type],
      channels: Object.fromEntries(PEOPLE.map((person, i) => [person, channels[i]])),
    })
  })
})
