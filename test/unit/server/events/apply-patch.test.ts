import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { eq } from 'drizzle-orm'
import {
  applyEventPatch,
  type AppDb,
  type EventActor,
  type EventPatch,
} from '~~/server/events'
import { createFixedLocation } from '~~/server/locations'
import type { EventType } from '~~/shared/utils/registration'
import { createTestDb, type TestDb } from '../../../helpers/test-db'
import { loadNotificationJobs } from '../../../helpers/notification-jobs'

let testDb: TestDb
let db: AppDb

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
})

afterEach(async () => {
  await testDb.cleanup()
})

const FUTURE_DATE = '2099-06-01'

async function seedUser(opts: { role?: 'member' | 'admin' | 'superuser', suffix?: string } = {}): Promise<number> {
  const { schema } = testDb
  const [user] = await testDb.db.insert(schema.users).values({
    email: `user${opts.suffix ?? Date.now()}-${Math.random()}@example.com`,
    firstName: 'Test',
    lastName: 'User',
    role: opts.role ?? 'member',
    membershipStatus: 'active',
    hasLadvStartpass: 0,
  }).returning()
  return user!.id
}

type SeedEventOpts = {
  type?: EventType
  createdBy: number
  date?: string | null
  endDate?: string | null
  startTime?: string | null
  duration?: number | null
  location?: string | null
  description?: string | null
  priority?: 'A' | 'B' | 'C' | null
}

async function seedEvent(opts: SeedEventOpts): Promise<number> {
  const { schema } = testDb
  const [event] = await testDb.db.insert(schema.events).values({
    type: opts.type ?? 'competition',
    name: 'Test-Event',
    date: opts.date === undefined ? FUTURE_DATE : opts.date,
    endDate: opts.endDate ?? null,
    startTime: opts.startTime ?? null,
    duration: opts.duration ?? null,
    location: opts.location ?? null,
    description: opts.description ?? null,
    priority: opts.priority ?? null,
    createdBy: opts.createdBy,
  }).returning()
  return event!.id
}

async function seedRegisteredAttendee(eventId: number): Promise<number> {
  const { schema } = testDb
  const userId = await seedUser({ suffix: `attendee-${Math.random()}` })
  await testDb.db.insert(schema.registrations).values({
    eventId,
    userId,
    status: 'registered',
    notes: null,
    wishDisciplines: [],
    ladvDisciplines: null,
  })
  return userId
}

async function loadEvent(id: number) {
  const { schema } = testDb
  return testDb.db.query.events.findFirst({ where: eq(schema.events.id, id) })
}

function selfActor(userId: number): EventActor {
  return { kind: 'self', userId }
}

function adminActor(userId: number): EventActor {
  return { kind: 'admin', userId, canSetPriority: true }
}

describe('applyEventPatch — Core-Field-Notifications', () => {
  it('Core-Field-Change (date) → event_changed-Notification an Angemeldete', async () => {
    const ownerId = await seedUser()
    const eventId = await seedEvent({ createdBy: ownerId, date: FUTURE_DATE, location: 'Berlin' })
    await seedRegisteredAttendee(eventId)

    await applyEventPatch(eventId, { date: '2099-07-01' }, selfActor(ownerId), { db })

    expect((await loadEvent(eventId))?.date).toBe('2099-07-01')
    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ type: 'event_changed', actorUserId: ownerId })
  })

  it('event_changed names the address of the new fixed location', async () => {
    await createFixedLocation(db, { name: 'Potsdam', address: 'Weg 1', mapsUrl: null })
    const ownerId = await seedUser()
    const eventId = await seedEvent({ createdBy: ownerId, location: 'Berlin' })
    await seedRegisteredAttendee(eventId)

    await applyEventPatch(eventId, { location: 'Potsdam' }, selfActor(ownerId), { db })

    const [job] = await loadNotificationJobs(testDb)
    expect(job!.payload).toMatchObject({ eventLocation: 'Potsdam', eventAddress: 'Weg 1' })
  })

  it('Core-Field-Change (location) → event_changed', async () => {
    const ownerId = await seedUser()
    const eventId = await seedEvent({ createdBy: ownerId, location: 'Berlin' })
    await seedRegisteredAttendee(eventId)

    await applyEventPatch(eventId, { location: 'Potsdam' }, selfActor(ownerId), { db })

    const jobs = await loadNotificationJobs(testDb)
    expect(jobs).toHaveLength(1)
    expect(jobs[0]!.type).toBe('event_changed')
  })

  it('Nicht-Core-Change (description) → keine Notification', async () => {
    const ownerId = await seedUser()
    const eventId = await seedEvent({ createdBy: ownerId, description: 'alt' })
    await seedRegisteredAttendee(eventId)

    await applyEventPatch(eventId, { description: 'neu' }, selfActor(ownerId), { db })

    expect((await loadEvent(eventId))?.description).toBe('neu')
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('opts.silent = true unterdrückt auch bei Core-Field-Change', async () => {
    const ownerId = await seedUser()
    const adminId = await seedUser({ role: 'superuser', suffix: 'admin' })
    const eventId = await seedEvent({ createdBy: ownerId, date: FUTURE_DATE })
    await seedRegisteredAttendee(eventId)

    await applyEventPatch(
      eventId,
      { date: '2099-07-01' },
      adminActor(adminId),
      { db },
      { silent: true },
    )

    expect((await loadEvent(eventId))?.date).toBe('2099-07-01')
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })

  it('Keine Angemeldeten → keine Notification, Update läuft trotzdem', async () => {
    const ownerId = await seedUser()
    const eventId = await seedEvent({ createdBy: ownerId, date: FUTURE_DATE })

    await applyEventPatch(eventId, { date: '2099-07-01' }, selfActor(ownerId), { db })

    expect((await loadEvent(eventId))?.date).toBe('2099-07-01')
    expect(await loadNotificationJobs(testDb)).toHaveLength(0)
  })
})

describe('applyEventPatch — Priority-Gating', () => {
  it('Admin + Competition (hasCompetitionMetadata) darf priority setzen', async () => {
    const adminId = await seedUser({ role: 'admin' })
    const eventId = await seedEvent({ createdBy: adminId, type: 'competition' })

    await applyEventPatch(eventId, { priority: 'A' }, adminActor(adminId), { db })

    expect((await loadEvent(eventId))?.priority).toBe('A')
  })

  it('Superuser + Competition darf priority setzen', async () => {
    const suId = await seedUser({ role: 'superuser' })
    const eventId = await seedEvent({ createdBy: suId, type: 'competition' })

    await applyEventPatch(eventId, { priority: 'B' }, adminActor(suId), { db })

    expect((await loadEvent(eventId))?.priority).toBe('B')
  })

  it('Owner (kein Admin) darf priority NICHT setzen → priority_not_allowed', async () => {
    const ownerId = await seedUser()
    const eventId = await seedEvent({ createdBy: ownerId, type: 'competition' })

    await expect(
      applyEventPatch(eventId, { priority: 'A' }, selfActor(ownerId), { db }),
    ).rejects.toMatchObject({ code: 'priority_not_allowed' })

    expect((await loadEvent(eventId))?.priority).toBeNull()
  })

  it('Admin + Training (kein hasCompetitionMetadata) → priority_not_allowed', async () => {
    const adminId = await seedUser({ role: 'admin' })
    const eventId = await seedEvent({ createdBy: adminId, type: 'training' })

    await expect(
      applyEventPatch(eventId, { priority: 'A' }, adminActor(adminId), { db }),
    ).rejects.toMatchObject({ code: 'priority_not_allowed' })
  })

  it('Owner (kein Admin) speichert mit unveränderter priority', async () => {
    const ownerId = await seedUser()
    const eventId = await seedEvent({ createdBy: ownerId, type: 'competition', priority: 'A' })

    await applyEventPatch(eventId, { name: 'Neuer Name', priority: 'A' }, selfActor(ownerId), { db })

    expect(await loadEvent(eventId)).toMatchObject({ name: 'Neuer Name', priority: 'A' })
  })

  it('Training (kein hasCompetitionMetadata) lässt sich mit priority: null speichern', async () => {
    const adminId = await seedUser({ role: 'admin' })
    const eventId = await seedEvent({ createdBy: adminId, type: 'training' })

    await applyEventPatch(eventId, { name: 'Neuer Name', priority: null }, adminActor(adminId), { db })

    expect((await loadEvent(eventId))?.name).toBe('Neuer Name')
  })

  it('priority: null explizit setzen funktioniert bei Admin + Competition', async () => {
    const adminId = await seedUser({ role: 'admin' })
    const eventId = await seedEvent({ createdBy: adminId, type: 'competition', priority: 'A' })

    await applyEventPatch(eventId, { priority: null }, adminActor(adminId), { db })

    expect((await loadEvent(eventId))?.priority).toBeNull()
  })
})

describe('applyEventPatch — date', () => {
  // In Berlin ist schon der 11. Mai.
  const now = new Date('2026-05-10T22:30:00Z')

  async function patchDate(saved: string | null, patch: EventPatch) {
    const adminId = await seedUser({ role: 'admin' })
    const eventId = await seedEvent({ createdBy: adminId, date: saved })
    await applyEventPatch(eventId, patch, adminActor(adminId), { db, now })
    return loadEvent(eventId)
  }

  it('rejects moving an event into the past, also for admins', async () => {
    await expect(patchDate('2026-05-20', { date: '2026-05-10' })).rejects.toMatchObject({ code: 'date_in_past' })
    await expect(patchDate('2026-05-01', { date: '2026-05-02' })).rejects.toMatchObject({ code: 'date_in_past' })
    await expect(patchDate(null, { date: '2026-05-10' })).rejects.toMatchObject({ code: 'date_in_past' })
  })

  it('accepts today in Berlin time', async () => {
    expect((await patchDate('2026-05-20', { date: '2026-05-11' }))?.date).toBe('2026-05-11')
  })

  it('corrects a past event as long as its date stays the same', async () => {
    expect((await patchDate('2026-05-01', { name: 'Korrigiert' }))?.name).toBe('Korrigiert')
    expect((await patchDate('2026-05-01', { name: 'Korrigiert', date: '2026-05-01' }))?.name).toBe('Korrigiert')
  })

  it('saves an event without a date but never removes one', async () => {
    expect((await patchDate(null, { name: 'Termin offen', date: null }))?.name).toBe('Termin offen')
    await expect(patchDate('2026-05-20', { date: null })).rejects.toMatchObject({ code: 'date_required' })
  })
})

describe('applyEventPatch — times', () => {
  async function patchTimes(saved: { startTime?: string | null, duration?: number | null }, patch: EventPatch) {
    const ownerId = await seedUser()
    const eventId = await seedEvent({ createdBy: ownerId, ...saved })
    await applyEventPatch(eventId, patch, selfActor(ownerId), { db })
    return loadEvent(eventId)
  }

  it('changes start and duration', async () => {
    expect(await patchTimes({ startTime: '18:30', duration: 90 }, { startTime: '17:00' }))
      .toMatchObject({ startTime: '17:00', duration: 90 })
    expect(await patchTimes({ startTime: '18:30', duration: 90 }, { duration: null }))
      .toMatchObject({ startTime: '18:30', duration: null })
  })

  it('saves a new end as entered, even if someone has moved the start meanwhile', async () => {
    expect(await patchTimes({ startTime: '17:30', duration: 120 }, { endTime: '20:00' }))
      .toMatchObject({ startTime: '17:30', duration: 150 })
  })

  it.each([
    ['the start is after the new end by now', { startTime: '20:30', duration: 30 }, { endTime: '20:00' }],
    ['a new end has no start anymore', {}, { endTime: '20:00' }],
    ['the end would be on the next day', { startTime: '18:30', duration: 90 }, { startTime: '23:00' }],
    ['the duration goes past midnight', { startTime: '22:00' }, { duration: 150 }],
    ['the start is removed but not the end', { startTime: '18:30', duration: 90 }, { startTime: null }],
    ['the start is no time of day', {}, { startTime: '25:00' }],
  ])('rejects the change when %s', async (_, saved, patch) => {
    await expect(patchTimes(saved, patch)).rejects.toMatchObject({ code: 'invalid_times' })
  })

  it.each([
    ['without a start', { startTime: null, duration: 90 }],
    ['for several days', { startTime: '18:00', duration: 48 * 60 }],
  ])('keeps an old duration %s when other fields change', async (_, saved) => {
    expect(await patchTimes(saved, { name: 'Neuer Name' })).toMatchObject({ name: 'Neuer Name', ...saved })
    expect(await patchTimes(saved, { name: 'Neuer Name', ...saved })).toMatchObject({ name: 'Neuer Name', ...saved })
  })
})

describe('applyEventPatch — several days', () => {
  // In Berlin ist schon der 3. Mai.
  const now = new Date('2026-05-02T22:30:00Z')
  const running = { date: '2026-05-01', endDate: '2026-05-05' }
  const upcoming = { date: '2026-05-20', endDate: '2026-05-24' }
  const past = { date: '2026-04-01', endDate: '2026-04-05' }

  async function patchDays(saved: Omit<SeedEventOpts, 'createdBy'>, patch: EventPatch) {
    const adminId = await seedUser({ role: 'admin' })
    const eventId = await seedEvent({ createdBy: adminId, ...saved })
    await applyEventPatch(eventId, patch, adminActor(adminId), { db, now })
    return loadEvent(eventId)
  }

  it('turns an event with times into a multi-day one and back', async () => {
    const single = { date: '2026-05-20', startTime: '18:30', duration: 90 }
    expect(await patchDays(single, { endDate: '2026-05-24', startTime: null, duration: null }))
      .toMatchObject({ ...upcoming, startTime: null, duration: null })
    expect(await patchDays(upcoming, { endDate: null, startTime: '18:30', duration: 90 })).toMatchObject({ ...single, endDate: null })
  })

  it('corrects and extends a running event', async () => {
    expect(await patchDays(running, { name: 'Lager', date: '2026-05-01' })).toMatchObject({ name: 'Lager', ...running })
    expect((await patchDays(running, { endDate: '2026-05-07' }))?.endDate).toBe('2026-05-07')
    // Heute ist noch nicht vergangen.
    expect((await patchDays(running, { endDate: '2026-05-03' }))?.endDate).toBe('2026-05-03')
    expect((await patchDays({ date: '2026-05-02' }, { endDate: '2026-05-04' }))?.endDate).toBe('2026-05-04')
  })

  it('corrects a past event as long as its days stay the same', async () => {
    expect((await patchDays(past, { name: 'Lager', ...past }))?.name).toBe('Lager')
  })

  it.each([
    ['the last day', running, { endDate: '2026-05-02' }],
    ['the last day of a past event', past, { endDate: '2026-04-06' }],
    ['the first day', running, { date: '2026-05-02' }],
    ['a running event by leaving only its first day', running, { endDate: null }],
  ])('does not move into the past: %s', async (_, saved, patch) => {
    await expect(patchDays(saved, patch)).rejects.toMatchObject({ code: 'date_in_past' })
  })

  it.each([
    ['is the first', upcoming, { endDate: '2026-05-20' }],
    ['is before the first', upcoming, { endDate: '2026-05-19' }],
    ['is passed by the first', upcoming, { date: '2026-05-24' }],
    ['has no first', { date: null }, { endDate: '2026-05-24' }],
  ])('rejects a last day that %s', async (_, saved, patch) => {
    await expect(patchDays(saved, patch)).rejects.toMatchObject({ code: 'invalid_last_day' })
  })

  it.each([
    ['a last day for an event with a start', { date: '2026-05-20', startTime: '18:30' }, { endDate: '2026-05-24' }],
    ['a last day together with a new end', { date: '2026-05-20', startTime: '18:30' }, { endDate: '2026-05-24', endTime: '20:00' }],
    ['a last day for an event with an old duration', { date: '2026-05-20', duration: 90 }, { endDate: '2026-05-24' }],
    ['a start for a multi-day event', upcoming, { startTime: '18:30' }],
    ['a new end for a multi-day event', upcoming, { endTime: '20:00' }],
  ])('rejects %s', async (_, saved, patch) => {
    await expect(patchDays(saved, patch)).rejects.toMatchObject({ code: 'last_day_with_times' })
  })
})

describe('applyEventPatch — notifications for several days', () => {
  // In Berlin ist schon der 3. Mai.
  const now = new Date('2026-05-02T22:30:00Z')
  const running = { date: '2026-05-01', endDate: '2026-05-05' }

  async function notified(saved: Omit<SeedEventOpts, 'createdBy'>, patch: EventPatch) {
    const ownerId = await seedUser()
    const eventId = await seedEvent({ createdBy: ownerId, ...saved })
    await seedRegisteredAttendee(eventId)
    await applyEventPatch(eventId, patch, selfActor(ownerId), { db, now })
    return (await loadNotificationJobs(testDb)).map(({ type, payload }) => ({ type, payload }))
  }

  it('names the new last day', async () => {
    expect(await notified(running, { endDate: '2026-05-07' })).toEqual([{
      type: 'event_changed',
      payload: expect.objectContaining({
        eventPeriod: '1.–7. Mai 2026',
        changes: [{ field: 'date', label: 'Datum', before: '1.–5. Mai 2026', after: '1.–7. Mai 2026' }],
      }),
    }])
  })

  it('sends a single message with a single change when both days move', async () => {
    const jobs = await notified({ date: '2026-05-20', endDate: '2026-05-24' }, { date: '2026-05-30', endDate: '2026-06-03' })
    expect(jobs.map(j => j.payload.changes)).toEqual([
      [{ field: 'date', label: 'Datum', before: '20.–24. Mai 2026', after: '30. Mai – 3. Juni 2026' }],
    ])
  })

  it('names the day and the period when an event becomes a multi-day one', async () => {
    const single = { date: '2026-05-20', startTime: '18:30' }
    const [job] = await notified(single, { endDate: '2026-05-24', startTime: null })
    expect(job!.payload.changes).toEqual([
      { field: 'date', label: 'Datum', before: '20.05.2026', after: '20.–24. Mai 2026' },
      { field: 'startTime', label: 'Uhrzeit', before: '18:30', after: null },
    ])
  })

  it('still notifies on the last day but not after it', async () => {
    expect(await notified({ ...running, endDate: '2026-05-03' }, { location: 'Potsdam' })).toHaveLength(1)
    // Der Auftrag von oben bleibt der einzige.
    expect(await notified({ ...running, endDate: '2026-05-02' }, { location: 'Potsdam' })).toHaveLength(1)
  })
})

describe('applyEventPatch — two people at once', () => {
  it('keeps both changes when they touch different fields', async () => {
    const ownerId = await seedUser()
    const adminId = await seedUser({ role: 'admin' })
    const eventId = await seedEvent({ createdBy: ownerId, location: 'Berlin', description: 'alt' })

    await applyEventPatch(eventId, { location: 'Potsdam' }, selfActor(ownerId), { db })
    await applyEventPatch(eventId, { description: 'neu' }, adminActor(adminId), { db })

    expect(await loadEvent(eventId)).toMatchObject({ location: 'Potsdam', description: 'neu' })
  })

  describe('one adds a last day, the other changes the times', () => {
    const lastDay = { endDate: '2099-06-03' }

    /** Beide lesen das Event, bevor einer schreibt. Gespeichert wird in der Reihenfolge der Änderungen. */
    async function patchAtOnce(saved: Omit<SeedEventOpts, 'createdBy'>, ...patches: EventPatch[]) {
      const ownerId = await seedUser()
      const eventId = await seedEvent({ createdBy: ownerId, ...saved })
      await Promise.all(patches.map(patch => applyEventPatch(eventId, patch, selfActor(ownerId), { db })))
      return loadEvent(eventId)
    }

    it('drops the last day when the times are saved last', async () => {
      expect(await patchAtOnce({}, lastDay, { startTime: '18:30' })).toMatchObject({ endDate: null, startTime: '18:30' })
      expect(await patchAtOnce({ startTime: '18:30' }, { ...lastDay, startTime: null }, { endTime: '20:00' }))
        .toMatchObject({ endDate: null, duration: 90 })
    })

    it('drops the times when the last day is saved last', async () => {
      expect(await patchAtOnce({}, { startTime: '18:30', duration: 90 }, lastDay))
        .toMatchObject({ ...lastDay, startTime: null, duration: null })
    })
  })
})

describe('applyEventPatch — Authorization', () => {
  it('Fremder Owner ohne Admin-Rolle → forbidden', async () => {
    const ownerId = await seedUser({ suffix: 'owner' })
    const strangerId = await seedUser({ suffix: 'stranger' })
    const eventId = await seedEvent({ createdBy: ownerId })

    await expect(
      applyEventPatch(eventId, { name: 'Hijack' }, selfActor(strangerId), { db }),
    ).rejects.toMatchObject({ code: 'forbidden' })

    expect((await loadEvent(eventId))?.name).toBe('Test-Event')
  })

  it('Admin darf fremdes Event patchen', async () => {
    const ownerId = await seedUser({ suffix: 'owner' })
    const adminId = await seedUser({ role: 'admin', suffix: 'admin' })
    const eventId = await seedEvent({ createdBy: ownerId })

    await applyEventPatch(eventId, { name: 'Neuer Name' }, adminActor(adminId), { db })

    expect((await loadEvent(eventId))?.name).toBe('Neuer Name')
  })

  it('Unbekannte Event-ID → event_not_found', async () => {
    const ownerId = await seedUser()

    await expect(
      applyEventPatch(99999, { name: 'foo' }, selfActor(ownerId), { db }),
    ).rejects.toMatchObject({ code: 'event_not_found' })
  })
})
