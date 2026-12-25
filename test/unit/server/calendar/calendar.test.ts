import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openCalendarSubscription, renderCalendar, resetCalendarLink, saveCalendarSettings } from '~~/server/calendar'
import type { EventInsert } from '~~/server/events'
import { createFixedLocation, updateFixedLocation } from '~~/server/locations'
import { encodeEventId } from '~~/server/utils/sqids'
import type { RegistrationStatus } from '~~/shared/utils/registration'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

const BASE_URL = 'https://app.example'
/** 2026-06-10 in Berlin (UTC noch der 9.). */
const NOW = new Date('2026-06-09T22:30:00Z')
const CHANGED = new Date('2026-06-01T08:00:00Z')

let testDb: TestDb
let db: TestDb['db']
let me: number

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
  me = await seedUser()
})

afterEach(() => testDb.cleanup())

let userCounter = 0

async function seedUser(values: Partial<typeof testDb.schema.users.$inferInsert> = {}): Promise<number> {
  const [user] = await db.insert(testDb.schema.users)
    .values({ email: `user${++userCounter}@example.com`, membershipStatus: 'active', ...values }).returning()
  return user!.id
}

async function seedEvent(values: Partial<EventInsert> = {}, status?: RegistrationStatus): Promise<number> {
  const [event] = await db.insert(testDb.schema.events)
    .values({ type: 'training', name: 'Bahntraining', date: '2026-07-01', updatedAt: CHANGED, ...values }).returning()
  if (status) await seedRegistration(event!.id, status)
  return event!.id
}

async function seedRegistration(eventId: number, status: RegistrationStatus, userId = me, updatedAt = CHANGED) {
  await db.insert(testDb.schema.registrations).values({ eventId, userId, status, updatedAt })
}

async function feed(userId = me, now = NOW): Promise<string> {
  const { token } = await openCalendarSubscription(db, userId)
  const text = await renderCalendar(db, { token, now, baseUrl: BASE_URL })
  if (text === null) throw new Error('unknown link')
  return text
}

/** Termine, wie eine Kalender-App sie liest: Zeilen zusammengefügt, Maskierung aufgelöst. */
async function entries(userId = me, now = NOW): Promise<Record<string, string>[]> {
  const lines = (await feed(userId, now)).replaceAll('\r\n ', '').split('\r\n')
  const found: Record<string, string>[] = []
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') found.push({})
    const colon = line.indexOf(':')
    const value = line.slice(colon + 1).replace(/\\(.)/g, (_, char) => char === 'n' ? '\n' : char)
    if (found.length) found.at(-1)![line.slice(0, colon)] ??= value
  }
  return found
}

const titles = async (userId = me, now = NOW) => (await entries(userId, now)).map(entry => entry.SUMMARY)

describe('calendar entry', () => {
  it('shows name, time, place and a link to the event page', async () => {
    const id = await seedEvent({ startTime: '18:30', duration: 90, location: 'Stadion' })

    expect(await entries()).toEqual([expect.objectContaining({
      SUMMARY: 'Bahntraining',
      DTSTART: '20260701T163000Z',
      DTEND: '20260701T180000Z',
      LOCATION: 'Stadion',
      DESCRIPTION: `Noch keine Antwort\n${BASE_URL}/${encodeEventId(id)}`,
    })])
  })
})

describe('place of a calendar entry', () => {
  it('adds the address of the fixed location, for manual events only', async () => {
    await createFixedLocation(db, { name: 'Stadion', address: 'Weg 1, 10829 Berlin', mapsUrl: null })
    await seedEvent({ location: 'stadion ' })
    await seedEvent({ location: 'Park' })
    await seedEvent({ type: 'ladv', location: 'Stadion' }, 'registered')

    expect((await entries()).map(entry => entry.LOCATION)).toEqual(['stadion, Weg 1, 10829 Berlin', 'Park', 'Stadion'])
  })

  it('counts as changed when the fixed location changes', async () => {
    await seedEvent({ location: 'Stadion' })
    expect((await entries())[0]!.DTSTAMP).toBe('20260601T080000Z')

    const { id } = await createFixedLocation(db, { name: 'Stadion', address: null, mapsUrl: null })
    await updateFixedLocation(db, id, { name: 'Stadion', address: 'Weg 1', mapsUrl: null })
    const { updatedAt } = (await db.query.fixedLocations.findFirst())!

    expect((await entries())[0]!.DTSTAMP).toBe(`${updatedAt.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`)
  })
})

describe('time of a calendar entry', () => {
  it('assumes two hours when the end is unknown and says so', async () => {
    await seedEvent({ startTime: '18:30' })
    const [entry] = await entries()

    expect(entry).toMatchObject({ DTSTART: '20260701T163000Z', DTEND: '20260701T183000Z' })
    expect(entry!.DESCRIPTION).toContain('\nEnde nicht angegeben\n')
  })

  it('takes the whole day without a start time, even if the duration is known', async () => {
    await seedEvent({ duration: 90 })
    const [entry] = await entries()

    expect(entry).toMatchObject({ 'DTSTART;VALUE=DATE': '20260701', 'DTEND;VALUE=DATE': '20260702' })
    expect(entry!.DESCRIPTION).not.toContain('Ende')
  })

  it('covers every day of an event over several days', async () => {
    await seedEvent({ date: '2027-05-01', endDate: '2027-05-03' })
    await seedEvent({ date: '2027-12-30', endDate: '2027-12-31' })

    expect(await entries()).toMatchObject([
      { 'DTSTART;VALUE=DATE': '20270501', 'DTEND;VALUE=DATE': '20270504' },
      { 'DTSTART;VALUE=DATE': '20271230', 'DTEND;VALUE=DATE': '20280101' },
    ])
  })

  it.each([
    ['winter', '2027-01-15', '18:00', '20270115T170000Z'],
    ['summer', '2027-07-15', '18:00', '20270715T160000Z'],
    ['the evening before the clocks go forward', '2027-03-27', '18:00', '20270327T170000Z'],
    ['the morning after the clocks went forward', '2027-03-28', '03:30', '20270328T013000Z'],
    ['the day the clocks go forward', '2027-03-28', '10:00', '20270328T080000Z'],
    ['the day the clocks go back', '2027-10-31', '10:00', '20271031T090000Z'],
  ])('starts at the right moment in %s', async (_, date, startTime, expected) => {
    await seedEvent({ date, startTime, duration: 60 })

    expect(await entries()).toMatchObject([{ DTSTART: expected }])
  })

  it('moves along with the event instead of appearing twice', async () => {
    const id = await seedEvent({ startTime: '18:30' })
    const [before] = await entries()
    await db.update(testDb.schema.events).set({ date: '2026-07-08' }).where(eq(testDb.schema.events.id, id))
    const after = await entries()

    expect(after).toHaveLength(1)
    expect(after[0]!.DTSTART).toBe('20260708T163000Z')
    expect(before!.UID).toMatch(/.+@.+/)
    expect(after[0]!.UID).toBe(before!.UID)
  })

  it('keeps its identity whatever address the app has', async () => {
    await seedEvent()
    const { token } = await openCalendarSubscription(db, me)
    const uid = async (baseUrl: string) => (await renderCalendar(db, { token, now: NOW, baseUrl }))!.match(/^UID:.*$/m)![0]

    expect(await uid('https://preview.example')).toBe(await uid(BASE_URL))
  })

  it('disappears with the event', async () => {
    const id = await seedEvent()
    await db.delete(testDb.schema.events).where(eq(testDb.schema.events.id, id))

    expect(await entries()).toEqual([])
  })
})

describe('text of a calendar entry', () => {
  const link = (id: number) => `${BASE_URL}/${encodeEventId(id)}`
  const cancelledAt = new Date('2026-06-05T10:00:00Z')

  it('lists everything there is to know, in a fixed order', async () => {
    const id = await seedEvent({
      type: 'competition',
      startTime: '10:00',
      registrationDeadline: '2026-06-20',
      cancelledAt,
      cancelReason: 'Gewitter',
      description: 'Spikes mitbringen.',
    }, 'registered')

    expect((await entries())[0]!.DESCRIPTION).toBe([
      'Du bist angemeldet',
      'Ende nicht angegeben',
      'Meldeschluss: Sa, 20. Juni 2026',
      'Absage-Grund: Gewitter',
      'Spikes mitbringen.',
      link(id),
    ].join('\n'))
  })

  it.each([
    ['yes', 'Du bist dabei'],
    ['maybe', 'Deine Antwort: Vielleicht'],
    ['no', 'Du bist nicht dabei'],
    ['canceled', 'Du bist abgemeldet'],
  ] as const)('says what the member answered: %s', async (status, line) => {
    const id = await seedEvent({}, status)

    expect((await entries())[0]!.DESCRIPTION).toBe(`${line}\n${link(id)}`)
  })

  it('mentions a missing answer only while it can still be given', async () => {
    const past = await seedEvent({ date: '2026-06-09' })
    await seedEvent({ date: '2026-06-10' })
    await seedEvent({ date: '2026-06-08', endDate: '2026-06-10' })
    const cancelled = await seedEvent({ date: '2026-06-11', cancelledAt })

    const byLink = new Map((await entries()).map(entry => [entry.DESCRIPTION!.split('\n').at(-1), entry.DESCRIPTION]))
    expect(byLink.get(link(past))).toBe(link(past))
    expect(byLink.get(link(cancelled))).toBe(link(cancelled))
    expect([...byLink.values()].filter(text => text!.startsWith('Noch keine Antwort\n'))).toHaveLength(2)
  })

  it('marks tentative and cancelled events in the title, cancelled wins', async () => {
    await seedEvent({ name: 'A' }, 'yes')
    await seedEvent({ name: 'B' }, 'maybe')
    await seedEvent({ name: 'C', cancelledAt }, 'yes')
    await seedEvent({ name: 'D', cancelledAt }, 'maybe')

    expect(await titles()).toEqual(['A', 'Vielleicht: B', 'Abgesagt: C', 'Abgesagt: D'])
    expect(await feed()).not.toContain('CANCELLED')
  })

  it('blocks time only for events the member goes to', async () => {
    await seedEvent({ name: 'zugesagt' }, 'yes')
    await seedEvent({ name: 'angemeldet', type: 'competition' }, 'registered')
    await seedEvent({ name: 'offen' })
    await seedEvent({ name: 'vielleicht' }, 'maybe')
    await seedEvent({ name: 'nein' }, 'no')
    await seedEvent({ name: 'fällt aus', cancelledAt }, 'yes')

    expect((await entries()).map(entry => entry.TRANSP))
      .toEqual(['OPAQUE', 'OPAQUE', 'TRANSPARENT', 'TRANSPARENT', 'TRANSPARENT', 'TRANSPARENT'])
  })

  it('blocks no time at all when the member wants every entry to be free', async () => {
    await seedEvent({ name: 'zugesagt' }, 'yes')
    await seedEvent({ name: 'angemeldet', type: 'competition' }, 'registered')
    await seedEvent({ name: 'offen' })
    const transparency = async () => (await entries()).map(entry => entry.TRANSP)

    await saveCalendarSettings(db, me, { blocksTime: false })
    expect(await transparency()).toEqual(['TRANSPARENT', 'TRANSPARENT', 'TRANSPARENT'])

    await saveCalendarSettings(db, me, { blocksTime: true })
    expect(await transparency()).toEqual(['OPAQUE', 'OPAQUE', 'TRANSPARENT'])
  })

  it('carries the time of the last change to the event or the own answer', async () => {
    await seedEvent({ updatedAt: new Date('2026-06-02T08:00:00Z') })
    const answered = await seedEvent({ updatedAt: new Date('2026-06-02T08:00:00Z') })
    await seedRegistration(answered, 'yes', me, new Date('2026-06-03T09:30:00Z'))
    const changed = await seedEvent({ updatedAt: new Date('2026-06-04T08:00:00Z') })
    await seedRegistration(changed, 'yes', me, new Date('2026-06-03T09:30:00Z'))

    expect((await entries()).map(entry => entry.DTSTAMP)).toEqual(['20260602T080000Z', '20260603T093000Z', '20260604T080000Z'])
  })
})

describe('calendar format', () => {
  it('is a calendar with the name of the club', async () => {
    const text = await feed()

    expect(text).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/)
    expect(text).toContain('\r\nX-WR-CALNAME:Berlin Track Club\r\n')
  })

  it('masks characters with a meaning of their own', async () => {
    await seedEvent({ name: 'Bahn, Wald; C:\\Weg', description: 'eins\r\nzwei\nBEGIN:VEVENT' })
    const text = await feed()

    expect(text).toContain('SUMMARY:Bahn\\, Wald\\; C:\\\\Weg\r\n')
    expect(text).toContain('eins\\nzwei\\nBEGIN:VEVENT\\n')
    expect(text.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/)
  })

  it('drops control characters, which would make the calendar unreadable', async () => {
    await seedEvent({ name: 'Bahn\u0007\u000Btraining' })

    expect(await titles()).toEqual(['Bahntraining'])
  })

  it('folds long lines without cutting umlauts or emojis apart', async () => {
    const name = `${'Übergrößenträger'.repeat(8)}${'🏃🏽‍♀️'.repeat(20)}`
    await seedEvent({ name, description: 'ä'.repeat(400) })

    const lines = (await feed()).split('\r\n')
    expect(Math.max(...lines.map(line => Buffer.byteLength(line)))).toBeLessThanOrEqual(75)
    expect(lines.join('')).not.toContain('\uFFFD')
    expect(lines.every(line => line.isWellFormed())).toBe(true)
    expect(await titles()).toEqual([name])
  })
})

describe('calendar link', () => {
  const render = (token: string) => renderCalendar(db, { token, now: NOW, baseUrl: BASE_URL })
  const setMembership = (membershipStatus: 'active' | 'inactive') =>
    db.update(testDb.schema.users).set({ membershipStatus }).where(eq(testDb.schema.users.id, me))

  it('stays the same every time the member opens the page', async () => {
    const first = await openCalendarSubscription(db, me)

    expect(first.token.length).toBeGreaterThanOrEqual(32)
    expect(await openCalendarSubscription(db, me)).toEqual(first)
  })

  it('is one and the same when two devices open the page at once', async () => {
    const [a, b] = await Promise.all([openCalendarSubscription(db, me), openCalendarSubscription(db, me)])

    expect(a.token).toBe(b.token)
  })

  it('is different for every member', async () => {
    const other = await openCalendarSubscription(db, await seedUser())

    expect(other.token).not.toBe((await openCalendarSubscription(db, me)).token)
  })

  it('leads nowhere when it was made up', async () => {
    expect(await render('made-up')).toBeNull()
  })

  it('stops working when it is reset, the new one keeps the settings', async () => {
    await seedEvent()
    await saveCalendarSettings(db, me, { social: 'none' })
    const { token: old } = await openCalendarSubscription(db, me)

    const { token, settings } = await resetCalendarLink(db, me)

    expect(await render(old)).toBeNull()
    expect(await render(token)).toContain('SUMMARY:Bahntraining')
    expect(settings).toEqual({ competition: 'attending', training: 'all', social: 'none', blocksTime: true })
  })

  it('shows an empty calendar while the membership is inactive and fills up again afterwards', async () => {
    await seedEvent()
    const { token } = await openCalendarSubscription(db, me)

    await setMembership('inactive')
    const empty = await render(token)
    expect(empty).toMatch(/^BEGIN:VCALENDAR\r\n[^]*END:VCALENDAR\r\n$/)
    expect(empty).not.toContain('VEVENT')

    await setMembership('active')
    expect(await render(token)).toContain('SUMMARY:Bahntraining')
  })

  it('is gone once the member is deleted', async () => {
    const { token } = await openCalendarSubscription(db, me)
    await db.delete(testDb.schema.users).where(eq(testDb.schema.users.id, me))

    expect(await render(token)).toBeNull()
  })
})

describe('calendar selection', () => {
  const STATUSES = {
    competition: { yes: 'registered', no: 'canceled' },
    training: { yes: 'yes', no: 'no' },
    social: { yes: 'yes', no: 'no' },
  } as const

  async function seedOneOfEach(type: 'competition' | 'training' | 'social') {
    await seedEvent({ type, name: 'offen' })
    await seedEvent({ type, name: 'zugesagt' }, STATUSES[type].yes)
    await seedEvent({ type, name: 'vielleicht' }, 'maybe')
    await seedEvent({ type, name: 'abgesagt' }, STATUSES[type].no)
  }

  const ALL = ['offen', 'zugesagt', 'Vielleicht: vielleicht', 'abgesagt']

  describe.each(['competition', 'training', 'social'] as const)('%s', (type) => {
    it.each([
      ['all', ALL],
      ['interested', ['zugesagt', 'Vielleicht: vielleicht']],
      ['attending', ['zugesagt']],
      ['none', []],
    ] as const)('with "%s" contains %j', async (level, expected) => {
      await seedOneOfEach(type)
      await saveCalendarSettings(db, me, { [type]: level })

      expect(await titles()).toEqual(expected)
    })
  })

  it('starts with all trainings and socials and only competitions the member goes to', async () => {
    await seedOneOfEach('competition')
    expect(await titles()).toEqual(['zugesagt'])

    await seedOneOfEach('training')
    await seedOneOfEach('social')
    expect(await titles()).toEqual(['zugesagt', ...ALL, ...ALL])
  })

  it.each(['ladv', 'ladv_external'] as const)('treats %s events as competitions', async (type) => {
    await seedEvent({ type, name: 'offen' })
    await seedEvent({ type, name: 'zugesagt' }, 'registered')

    expect(await titles()).toEqual(['zugesagt'])
  })

  it('changes one kind of event without touching the others or the link', async () => {
    const { token } = await openCalendarSubscription(db, me)
    await saveCalendarSettings(db, me, { training: 'none' })

    expect(await saveCalendarSettings(db, me, { competition: 'all' }))
      .toEqual({ token, settings: { competition: 'all', training: 'none', social: 'all', blocksTime: true } })
    expect(await openCalendarSubscription(db, me))
      .toEqual({ token, settings: { competition: 'all', training: 'none', social: 'all', blocksTime: true } })
  })

  it('ignores what other members answered and never names them', async () => {
    const other = await seedUser({ firstName: 'Frieda', lastName: 'Fremd' })
    const id = await seedEvent({ type: 'competition' })
    await seedRegistration(id, 'registered', other)
    expect(await titles()).toEqual([])

    await saveCalendarSettings(db, me, { competition: 'all' })
    expect(await titles()).toEqual(['Bahntraining'])
    expect(await feed()).not.toMatch(/Frieda|Fremd/)
  })
})

describe('calendar period', () => {
  it('reaches twelve months back and has no end', async () => {
    await seedEvent({ name: 'zu alt', date: '2025-06-09' })
    await seedEvent({ name: 'vor einem Jahr', date: '2025-06-10' })
    await seedEvent({ name: 'gestern', date: '2026-06-09' })
    await seedEvent({ name: 'heute', date: '2026-06-10' })
    await seedEvent({ name: 'in drei Jahren', date: '2029-06-10' })

    expect(await titles()).toEqual(['vor einem Jahr', 'gestern', 'heute', 'in drei Jahren'])
  })

  it('counts the last day of an event over several days', async () => {
    await seedEvent({ name: 'zu alt', date: '2025-06-05', endDate: '2025-06-09' })
    await seedEvent({ name: 'gerade noch', date: '2025-06-05', endDate: '2025-06-10' })

    expect(await titles()).toEqual(['gerade noch'])
  })

  it('leaves out events without a date', async () => {
    await seedEvent({ date: null })

    expect(await titles()).toEqual([])
  })
})
