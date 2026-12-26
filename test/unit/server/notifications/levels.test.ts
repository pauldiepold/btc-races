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
  nebenbei: () => notify({ type: 'thread_new_comment', recipients: [{ userId: member }], actorUserId: coach, payload: { threadTitle: 'Halle', roomLabel: 'Training', commentBodyMarkdown: 'Super', commentBodyHtml: '<p>Super</p>', threadLink: '/beitraege/1' } }, db),
  neuerWettkampf: () => notify({ type: 'new_competition', recipients: [{ userId: member }], actorUserId: coach, payload: event }, db),
  neuesTraining: () => notify({ type: 'new_training', recipients: [{ userId: member }], actorUserId: coach, payload: { ...event, eventType: 'training' } }, db),
  neuesSocial: () => notify({ type: 'new_social', recipients: [{ userId: member }], actorUserId: coach, payload: { ...event, eventType: 'social' } }, db),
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
      reminder_event: personal,
      thread_new_comment: casual,
      new_competition: casual,
      new_training: casual,
      new_social: casual,
    })
  })

  it('hides coach types from everyone else', async () => {
    const { preferences } = await loadPreferences(db, { userId: member, isCoach: false })
    const types = preferences.map(({ type }) => type)

    expect(types).toContain('thread_announcement')
    expect(types).not.toContain('admin_late_registration')
  })
})

describe('new events', () => {
  const TYPES = ['new_competition', 'new_training', 'new_social'] as const

  /** Was ein Mitglied eingestellt hatte, als es für alle neuen Events nur eine Art gab. */
  const seedOldChoice = (channel: NotificationChannel, enabled: 0 | 1) =>
    testDb.db.insert(testDb.schema.notificationPreferences).values({ userId: member, notificationType: 'new_event', channel, enabled })

  async function received() {
    return [await channelsOf('neuerWettkampf'), await channelsOf('neuesTraining'), await channelsOf('neuesSocial')]
  }
  async function shown() {
    const { preferences } = await loadPreferences(db, { userId: member, isCoach: false })
    return TYPES.map(wanted => preferences.find(({ type }) => type === wanted)!.push?.enabled)
  }

  it('arrive by push only, and the settings offer no email', async () => {
    expect(await received()).toEqual([[], [], []])
    await connect()
    expect(await received()).toEqual([['push'], ['push'], ['push']])

    const { preferences } = await loadPreferences(db, { userId: member, isCoach: false })
    expect(preferences.filter(({ type }) => type.startsWith('new_')).map(entry => Object.keys(entry).sort())).toEqual(TYPES.map(() => ['push', 'type']))
  })

  it('can be switched off separately', async () => {
    await connect()
    await choose('new_training', 'push', false)

    expect(await received()).toEqual([['push'], [], ['push']])
    expect(await shown()).toEqual([true, false, true])
  })

  it('stay switched off for members who had switched off all of them', async () => {
    await connect()
    await seedOldChoice('push', 0)

    expect(await received()).toEqual([[], [], []])
    expect(await shown()).toEqual([false, false, false])
  })

  it('follow the own choice as soon as there is one, the others keep the old setting', async () => {
    await connect()
    await seedOldChoice('push', 0)
    await choose('new_social', 'push', true)

    expect(await received()).toEqual([[], [], ['push']])
    expect(await shown()).toEqual([false, false, true])
  })

  it('send no single emails to members who had chosen email', async () => {
    await connect()
    await seedOldChoice('email', 1)

    expect(await received()).toEqual([['push'], ['push'], ['push']])
  })

  it('ignore the old setting of another member', async () => {
    await connect()
    await testDb.db.insert(testDb.schema.notificationPreferences).values({ userId: coach, notificationType: 'new_event', channel: 'push', enabled: 0 })

    expect(await received()).toEqual([['push'], ['push'], ['push']])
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
    const { preferences } = await choose('thread_new_comment', 'email', true)

    expect(preferences.find(({ type }) => type === 'thread_new_comment')).toMatchObject({ email: { enabled: true }, push: { enabled: true } })
  })

  it('overwrites an earlier choice', async () => {
    await choose('thread_new_comment', 'push', false)
    await choose('thread_new_comment', 'push', true)

    expect(await stateOf('thread_new_comment')).toMatchObject({ push: { enabled: true } })
  })

  it('ignores mandatory channels, channels a type does not have and types the member cannot see', async () => {
    await choose('thread_announcement', 'email', false)
    await choose('new_competition', 'email', true)
    await choose('admin_late_registration', 'push', false)

    expect(await testDb.db.select().from(testDb.schema.notificationPreferences)).toEqual([])
  })
})
