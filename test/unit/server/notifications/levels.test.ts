import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { loadPreferences, savePreferences } from '~~/server/notifications/preferences'
import { processQueue } from '~~/server/notifications/process'
import { notify, type NotifyDb } from '~~/server/notifications/service'
import { connectDevice, disconnectDevice } from '~~/server/push/subscriptions'
import type { NotificationChannel, NotificationType } from '~~/shared/types/notifications'
import { deliveringChannels } from '~~/shared/utils/notification/notification-channels'
import { seedUser } from '../../../helpers/seed-user'
import { createTestDb, type TestDb } from '../../../helpers/test-db'

let testDb: TestDb
let db: NotifyDb
let coach: number
let member: number

beforeEach(async () => {
  testDb = await createTestDb()
  db = testDb.db
  coach = await seedUser(testDb)
  member = await seedUser(testDb)
})

afterEach(async () => {
  await testDb.cleanup()
})

const endpoint = (userId: number) => `https://push.test/${userId}`
const connect = (userId = member) => connectDevice(db, userId, { endpoint: endpoint(userId), keys: { auth: 'a', p256dh: 'p' }, deviceHint: 'Android' })
const disconnect = (userId = member) => disconnectDevice(db, userId, endpoint(userId))
const choose = (type: NotificationType, channel: NotificationChannel, enabled: boolean) =>
  savePreferences(db, { userId: member, isCoach: false }, [{ type, channel, enabled }])

const event = { eventName: 'Sportfest', eventLink: '/1', eventType: 'ladv' as const }

const TRIGGERS = {
  wichtig: () => notify({
    type: 'thread_announcement',
    recipients: [{ userId: member }],
    actorUserId: coach,
    payload: { threadTitle: 'Wichtig', bodyMarkdown: 'Text', bodyHtml: '<p>Text</p>', threadLink: '/beitraege/1' },
  }, db),
  persönlich: () => notify({ type: 'reminder_event', recipients: [{ userId: member }], payload: event }, db),
  nebenbei: () => notify({ type: 'new_event', recipients: [{ userId: member }], actorUserId: coach, payload: event }, db),
}

/** Löst eine Nachricht aus, leert die Queue und nennt die Kanäle, über die sie ankam. */
async function channelsOf(trigger: keyof typeof TRIGGERS) {
  await TRIGGERS[trigger]()
  const channels: NotificationChannel[] = []
  await processQueue(db, { sendDelivery: async ({ channel }) => void channels.push(channel) })
  return channels.sort()
}

describe('what a member receives', () => {
  it('without a push device: important and personal messages by email, casual ones not at all', async () => {
    expect(await channelsOf('wichtig')).toEqual(['email'])
    expect(await channelsOf('persönlich')).toEqual(['email'])
    expect(await channelsOf('nebenbei')).toEqual([])
  })

  it('with a push device: only important messages twice, everything else by push', async () => {
    await connect()

    expect(await channelsOf('wichtig')).toEqual(['email', 'push'])
    expect(await channelsOf('persönlich')).toEqual(['push'])
    expect(await channelsOf('nebenbei')).toEqual(['push'])
  })

  it('can switch off push for announcements, the email still comes', async () => {
    await connect()
    await choose('thread_announcement', 'push', false)

    expect(await channelsOf('wichtig')).toEqual(['email'])
  })

  it('gets no email instead after switching off push for a personal topic', async () => {
    await connect()
    await choose('reminder_event', 'push', false)

    expect(await channelsOf('persönlich')).toEqual([])
  })

  it.each([
    [true, ['email']],
    [false, []],
  ])('keeps the own email choice (%s) whatever happens to the devices', async (enabled, withoutDevice) => {
    await choose('reminder_event', 'email', enabled)
    expect(await channelsOf('persönlich')).toEqual(withoutDevice)

    await connect()
    expect(await channelsOf('persönlich')).toEqual([...withoutDevice, 'push'])

    await disconnect()
    expect(await channelsOf('persönlich')).toEqual(withoutDevice)
  })

  it('does not count the device of another member', async () => {
    await connect(coach)

    expect(await channelsOf('persönlich')).toEqual(['email'])
  })
})

describe('loadPreferences', () => {
  /** Je Art die Kanäle, über die bei unveränderten Einstellungen etwas ankommt. */
  async function arrivingByType() {
    const { preferences, hasPushDevice } = await loadPreferences(db, { userId: member, isCoach: true })
    return Object.fromEntries(preferences.map(({ type, ...states }) => [type, deliveringChannels(states, hasPushDevice).sort().join('+')]))
  }

  it('shows for every type what actually arrives, without and with a push device', async () => {
    const without = await arrivingByType()
    await connect()
    const withDevice = await arrivingByType()

    const both = Object.fromEntries(Object.keys(without).map(type => [type, [without[type], withDevice[type]]]))
    const important = ['email', 'email+push']
    const personal = ['email', 'push']
    const casual = ['', 'push']
    expect(both).toEqual({
      thread_announcement: important,
      event_canceled: important,
      event_uncanceled: important,
      event_changed: important,
      reminder_deadline_athlete: important,
      reminder_deadline_admin: important,
      admin_late_registration: important,
      athlete_changed_after_ladv: important,
      athlete_canceled_after_ladv: important,
      admin_registered_member: personal,
      admin_changed_member_registration: personal,
      ladv_registered: personal,
      ladv_canceled: personal,
      registration_confirmation: personal,
      reminder_event: personal,
      thread_new_comment: casual,
      new_event: casual,
    })
  })

  it('hides coach types from everyone else', async () => {
    const { preferences } = await loadPreferences(db, { userId: member, isCoach: false })
    const types = preferences.map(({ type }) => type)

    expect(types).toContain('thread_announcement')
    expect(types).not.toContain('admin_late_registration')
  })
})

describe('savePreferences', () => {
  async function stateOf(type: NotificationType) {
    const { preferences } = await loadPreferences(db, { userId: member, isCoach: false })
    const { email, push } = preferences.find(entry => entry.type === type)!
    return { email, push }
  }

  it('stores only the switched channel, the other one keeps following the devices', async () => {
    await choose('reminder_event', 'push', false)
    expect(await stateOf('reminder_event')).toMatchObject({ push: { enabled: false }, email: { enabled: true, replacesPush: true } })

    await connect()
    expect(await stateOf('reminder_event')).toMatchObject({ push: { enabled: false }, email: { enabled: false, replacesPush: false } })
  })

  it('returns the new state', async () => {
    const { preferences } = await choose('new_event', 'email', true)

    expect(preferences.find(({ type }) => type === 'new_event')).toMatchObject({ email: { enabled: true }, push: { enabled: true } })
  })

  it('overwrites an earlier choice', async () => {
    await choose('new_event', 'push', false)
    await choose('new_event', 'push', true)

    expect(await stateOf('new_event')).toMatchObject({ push: { enabled: true } })
  })

  it('ignores mandatory channels and types the member cannot see', async () => {
    await choose('thread_announcement', 'email', false)
    await choose('admin_late_registration', 'push', false)

    expect(await testDb.db.select().from(testDb.schema.notificationPreferences)).toEqual([])
  })
})
