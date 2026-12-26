import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EmailMessage } from '~~/server/email/email.types'
import { emailService } from '~~/server/email/service'
import { pushService } from '~~/server/notifications/push'
import type { NotificationRecipient } from '~~/server/notifications/recipients'
import { channelRules, NOTIFICATION_TYPES } from '~~/server/notifications/registry'
import { sendDelivery, type NotifyOptions, type OutgoingDelivery } from '~~/server/notifications/service'
import type { NotificationType } from '~~/shared/types/notifications'

const event = {
  eventName: 'Sportfest',
  eventType: 'ladv' as const,
  eventDate: '1.–3. Feb. 2027',
  eventStart: '2027-02-01',
  eventPeriod: '1.–3. Feb. 2027',
  eventLocation: 'Stadion',
  eventAddress: 'Weg 1',
  eventMapsUrl: 'https://maps.example/stadion',
  registrationDeadline: 'Mi, 20. Jan. 2027',
  eventLink: 'http://test.local/abc',
}
const EVENT_FACTS = ['Sportfest', '1.–3. Feb. 2027', 'Stadion', 'Weg 1', 'http://test.local/abc']

const sprint = { label: '100 m (M30)' }
const road = { label: '5 km Straße (M30)' }

interface Example<T extends NotificationType> {
  payload: NotifyOptions<T>['payload']
  recipient?: Partial<NotificationRecipient>
  /** Muss in HTML und Text der E-Mail stehen. Fehlt nur bei Arten ohne E-Mail. */
  facts?: string[]
}

/** Je Art ein Beispiel mit allen Angaben. */
const EXAMPLES: { [T in NotificationType]: Example<T> } = {
  admin_registered_member: {
    payload: { ...event, disciplines: [sprint] },
    facts: [...EVENT_FACTS, 'Hallo Kim, Lena C. hat dich angemeldet.', '100 m (M30)', 'Mi, 20. Jan. 2027'],
  },
  admin_changed_member_registration: {
    payload: event,
    facts: [...EVENT_FACTS, 'Hallo Kim, Lena C. hat deine Anmeldung geändert.'],
  },
  ladv_registered: {
    payload: { ...event, disciplines: [sprint, road] },
    facts: [...EVENT_FACTS, 'Hallo Kim, Lena C. hat dich gemeldet.', '100 m (M30)', '5 km Straße (M30)'],
  },
  ladv_canceled: {
    payload: { ...event, disciplines: [sprint] },
    facts: [...EVENT_FACTS, 'Hallo Kim, Lena C. hat deine Meldung zurückgezogen.', '100 m (M30)'],
  },
  athlete_changed_after_ladv: {
    payload: { ...event, wishDisciplines: [sprint], ladvDisciplines: [road] },
    facts: [...EVENT_FACTS, 'Lena C. hat die Disziplinen', 'Gewünscht', '100 m (M30)', 'In LADV', '5 km Straße (M30)'],
  },
  athlete_canceled_after_ladv: {
    payload: { ...event, disciplines: [road] },
    facts: [...EVENT_FACTS, 'Lena C. hat sich abgemeldet', '5 km Straße (M30)'],
  },
  event_canceled: {
    payload: { ...event, reason: 'Sturm' },
    facts: [...EVENT_FACTS, 'Hallo Kim, Lena C. hat den Wettkampf abgesagt.', 'Sturm'],
  },
  event_uncanceled: {
    payload: event,
    facts: [...EVENT_FACTS, 'Hallo Kim, Lena C. hat die Absage zurückgenommen.'],
  },
  event_changed: {
    payload: { ...event, changes: [{ field: 'startTime', label: 'Uhrzeit', before: '18:00:00', after: '18:30' }] },
    facts: [...EVENT_FACTS, 'Lena C. hat die Uhrzeit geändert.', '18:00', '18:30'],
  },
  new_competition: { payload: event },
  new_training: { payload: { ...event, eventType: 'training' } },
  new_social: { payload: { ...event, eventType: 'social' } },
  weekly_overview: {
    payload: {
      period: { from: '2027-01-03T17:00:00.000Z', to: '2027-01-10T17:00:00.000Z' },
      events: [
        { eventName: 'Sportfest', eventType: 'ladv', eventDate: '1.–3. Feb. 2027', eventStart: '2027-02-01', eventLocation: 'Stadion', registrationDeadline: 'Mi, 20. Jan. 2027', eventLink: 'http://test.local/abc', createdBy: 2 },
        // Nur, was jedes Event hat
        { eventName: 'Spieleabend', eventType: 'social', eventLink: 'http://test.local/def', createdBy: null },
      ],
      eventsLink: 'http://test.local/',
    },
    recipient: { eventCategories: ['competition', 'social'] },
    facts: ['Hallo Kim, diese Events sind neu dabei.', 'Sportfest', '1.–3. Feb. 2027', 'Stadion', 'Meldeschluss: Mi, 20. Jan. 2027', 'http://test.local/abc', 'Spieleabend', 'http://test.local/def'],
  },
  reminder_deadline_athlete: {
    payload: { ...event, registrationDeadline: '20. Januar' },
    recipient: { disciplines: [{ ...sprint, ladvPending: true }] },
    facts: [...EVENT_FACTS, 'Hallo Kim, du bist angemeldet.', '20. Januar', 'Du startest? Dann musst du nichts tun.', '100 m (M30)', 'Noch nicht in LADV gemeldet'],
  },
  daily_ladv_todos: {
    payload: {
      nextDeadline: '20. Januar',
      near: [{ eventName: 'Sportfest', eventDate: '1.–3. Feb. 2027', eventStart: '2027-02-01', eventLocation: 'Stadion', registrationDeadline: 'Mi, 20. Jan. 2027', eventLink: 'http://test.local/abc', people: [{ name: 'Kim Beck', lines: ['Anmelden: 100 m, Männer'] }] }],
      // Nur, was jedes Event hat
      expired: [{ eventName: 'Hallenlauf', registrationDeadline: 'Do, 14. Jan. 2027', eventLink: 'http://test.local/def', people: [{ name: 'Alex Adam', lines: ['Abmelden: 800 m, Männer'] }] }],
      laterCount: 1,
      ladvTodosLink: 'http://test.local/admin/ladv-todos',
    },
    facts: [
      'Hallo Kim, in LADV ist noch etwas zu tun.', 'http://test.local/admin/ladv-todos',
      'Sportfest', '1.–3. Feb. 2027', 'Stadion', 'Meldeschluss: Mi, 20. Jan. 2027', 'http://test.local/abc', 'Kim Beck', 'Anmelden: 100 m, Männer',
      'Hallenlauf', 'Meldeschluss: Do, 14. Jan. 2027', 'http://test.local/def', 'Alex Adam', 'Abmelden: 800 m, Männer',
      'Dazu kommt 1 weiteres Todo mit späterem oder ohne Meldeschluss.',
    ],
  },
  reminder_event: {
    payload: event,
    recipient: { disciplines: [{ ...sprint, ladvPending: false }] },
    facts: [...EVENT_FACTS, 'Hallo Kim, hier sind die Infos', '100 m (M30)', 'In LADV gemeldet'],
  },
  admin_late_registration: {
    payload: { ...event, athleteName: 'Kim B.', action: 'reactivated', disciplines: [sprint] },
    facts: [...EVENT_FACTS, 'Kim B. hat sich kurz vor Meldeschluss wieder angemeldet.', '100 m (M30)', 'Mi, 20. Jan. 2027'],
  },
  thread_announcement: {
    payload: { threadTitle: 'Neue Halle', bodyMarkdown: 'Ab **Montag**', bodyHtml: '<p>Ab <strong>Montag</strong></p>', threadLink: 'http://test.local/beitraege/1' },
    facts: ['Ankündigung von Lena C.', 'Montag', 'http://test.local/beitraege/1'],
  },
  thread_new_comment: {
    payload: { threadTitle: 'Neue Halle', roomLabel: 'Training', commentBodyMarkdown: 'Super', commentBodyHtml: '<p>Super</p>', threadLink: 'http://test.local/beitraege/1', isReply: true, threadId: 1, commentId: 2 },
    facts: ['Es geht um deinen Kommentar in „Neue Halle“.', 'Lena C.', 'Super', 'http://test.local/beitraege/1'],
  },
}

const EMAIL_TYPES = NOTIFICATION_TYPES.filter(type => channelRules(type).channels.includes('email'))

const recipient: NotificationRecipient = { userId: 1, email: 'kim@example.invalid', firstName: 'Kim' }
const actor = { userId: 2, name: 'Lena C.', firstName: 'Lena' }

const sendEmail = vi.spyOn(emailService, 'sendEmail')
const sendPush = vi.spyOn(pushService, 'sendPushToUser')
const warn = vi.spyOn(console, 'warn')

beforeEach(() => {
  sendEmail.mockResolvedValue()
  sendPush.mockResolvedValue()
})

afterEach(() => {
  // Vue meldet fehlende und falsche Angaben einer Vorlage nur als Warnung.
  expect(warn).not.toHaveBeenCalled()
  vi.clearAllMocks()
})

/** Verschickt die Nachricht wie die Queue und liefert die E-Mail, die beim Provider ankäme. */
async function emailFor(delivery: Pick<OutgoingDelivery, 'type' | 'payload'> & Partial<OutgoingDelivery>): Promise<EmailMessage> {
  await sendDelivery({ channel: 'email', recipient, actor, ...delivery })
  const message = sendEmail.mock.lastCall![0]
  for (const content of [message.subject, message.html, message.text]) {
    expect(content).not.toMatch(/undefined|\bnull\b|NaN|\[object/)
  }
  return message
}

describe('email of every notification type', () => {
  it.each(EMAIL_TYPES)('%s: shows all details', async (type) => {
    const { payload, facts, recipient: extra } = EXAMPLES[type]
    const { html, text } = await emailFor({ type, payload, recipient: { ...recipient, ...extra } })
    expect(facts, 'EXAMPLES needs facts').toBeDefined()
    for (const fact of facts!) {
      expect(html).toContain(fact)
      expect(text).toContain(fact)
    }
  })

  it.each(EMAIL_TYPES)('%s: reads well for a member without first name when the details are missing', async (type) => {
    const { payload } = EXAMPLES[type]
    const { eventDate, eventStart, eventPeriod, eventLocation, eventAddress, eventMapsUrl, reason, isReply, ...rest } = payload as Record<string, unknown>
    await emailFor({ type, payload: rest, recipient: { userId: 1, email: 'kim@example.invalid' } })
  })
})

describe('messages whose triggering person no longer exists', () => {
  async function pushFor(type: NotificationType, payload: Record<string, unknown>) {
    await sendDelivery({ type, channel: 'push', recipient, actor: undefined, payload })
    const push = sendPush.mock.lastCall![1]
    return { title: push.title, body: push.body }
  }

  it.each(NOTIFICATION_TYPES)('%s: is sent on every channel it has', async (type) => {
    const { payload } = EXAMPLES[type]
    const { channels } = channelRules(type)
    const contents: string[] = []
    if (channels.includes('email')) {
      const { subject, html, text } = await emailFor({ type, payload, actor: undefined })
      contents.push(subject, html, text)
    }
    if (channels.includes('push')) {
      const { title, body } = await pushFor(type, payload)
      contents.push(title, body)
    }
    expect(contents).not.toEqual([])
    for (const content of contents) {
      expect(content).not.toMatch(/undefined|\bnull\b|Lena|von Ein /)
    }
  })

  it.each([
    ['admin_registered_member', 'Ein Coach hat dich angemeldet.', 'Ein Coach hat dich für Sportfest (1.–3. Feb. 2027) angemeldet.'],
    ['admin_changed_member_registration', 'Ein Coach hat deine Anmeldung geändert.', 'Ein Coach hat deine Anmeldung für Sportfest (1.–3. Feb. 2027) geändert.'],
    ['ladv_registered', 'Ein Coach hat dich gemeldet.', 'Ein Coach hat dich für Sportfest (1.–3. Feb. 2027) gemeldet.'],
    ['ladv_canceled', 'Ein Coach hat deine Meldung zurückgezogen.', 'Ein Coach hat deine Meldung für Sportfest (1.–3. Feb. 2027) zurückgezogen.'],
    ['athlete_changed_after_ladv', 'Ein Mitglied hat die Disziplinen', 'Ein Mitglied hat seinen Wunschstand für Sportfest (1.–3. Feb. 2027) geändert.'],
    ['athlete_canceled_after_ladv', 'Ein Mitglied hat sich abgemeldet', 'Ein Mitglied hat die Anmeldung für Sportfest (1.–3. Feb. 2027) storniert.'],
    ['event_uncanceled', 'Ein Coach hat die Absage zurückgenommen.', 'Sportfest (1.–3. Feb. 2027) findet doch statt.'],
    ['thread_announcement', 'Ankündigung von einem Mitglied', 'Ein Mitglied hat eine neue Ankündigung veröffentlicht.'],
  ] as const)('%s: names a neutral person instead', async (type, email, push) => {
    const { payload } = EXAMPLES[type]
    expect((await emailFor({ type, payload, actor: undefined })).text).toContain(email)
    expect((await pushFor(type, payload)).body).toBe(push)
  })

  it('name a neutral person in subjects and push titles, too', async () => {
    const reply = EXAMPLES.thread_new_comment.payload
    const comment = { ...reply, isReply: undefined }
    const subject = async (type: NotificationType, payload: Record<string, unknown>) => (await emailFor({ type, payload, actor: undefined })).subject

    expect(await subject('thread_announcement', EXAMPLES.thread_announcement.payload)).toBe('Ankündigung von einem Mitglied: Neue Halle')
    expect(await subject('thread_new_comment', comment)).toBe('Neuer Kommentar von einem Mitglied: Neue Halle')
    expect(await subject('thread_new_comment', reply)).toBe('Ein Mitglied hat dir geantwortet: Neue Halle')
    expect((await pushFor('thread_new_comment', comment)).title).toBe('Ein Mitglied in „Neue Halle"')
    expect((await pushFor('thread_new_comment', reply)).title).toBe('Ein Mitglied hat dir geantwortet: Neue Halle')
  })
})

describe('pushes on the device', () => {
  it('stack for every type except comments', async () => {
    const replacing: NotificationType[] = []
    for (const type of NOTIFICATION_TYPES.filter(type => channelRules(type).channels.includes('push'))) {
      await sendDelivery({ type, channel: 'push', recipient, actor, payload: EXAMPLES[type].payload })
      if (sendPush.mock.lastCall![1].tag !== undefined) replacing.push(type)
    }
    expect(replacing).toEqual(['thread_new_comment'])
  })
})

describe('jobs stored by older versions', () => {
  const oldEvent = { eventName: 'Sportfest', eventLink: 'http://test.local/abc' }

  it('are sent although they lack the event type', async () => {
    for (const type of ['event_canceled', 'event_uncanceled'] as const) {
      const { subject, text } = await emailFor({ type, payload: oldEvent })
      expect(subject).toContain('Sportfest')
      expect(text).toContain('http://test.local/abc')
    }
    await sendDelivery({ type: 'event_canceled', channel: 'push', recipient, actor, payload: oldEvent })
    expect(sendPush.mock.lastCall!.slice(0, 2)).toEqual([recipient.userId, { title: 'Wettkampf abgesagt', body: 'Sportfest wurde abgesagt.', url: 'http://test.local/abc' }])
  })

  it('show disciplines stored as plain labels, without the LADV status', async () => {
    const registered = await emailFor({ type: 'admin_registered_member', payload: { ...oldEvent, disciplines: ['100 m (M30)'] } })
    expect(registered.text).toMatch(/Disziplin\s+100 m \(M30\)/)
    expect(registered.text).not.toContain('LADV gemeldet')

    const changed = await emailFor({ type: 'athlete_changed_after_ladv', payload: { ...oldEvent, wishDisciplines: ['100 m (M30)'], ladvDisciplines: ['5 km (M30)'] } })
    expect(changed.text).toMatch(/Gewünscht\s+100 m \(M30\)/)
    expect(changed.text).toMatch(/In LADV\s+5 km \(M30\)/)
  })

  it('stack comments that lack the thread', async () => {
    const { threadId, commentId, ...payload } = EXAMPLES.thread_new_comment.payload as Record<string, unknown>
    await sendDelivery({ type: 'thread_new_comment', channel: 'push', recipient, actor, payload })
    expect(sendPush.mock.lastCall![1]).not.toHaveProperty('tag')
  })

  it('leave out disciplines they do not have', async () => {
    for (const type of ['athlete_changed_after_ladv', 'athlete_canceled_after_ladv', 'ladv_canceled'] as const) {
      expect((await emailFor({ type, payload: oldEvent })).text).toContain('Sportfest')
    }
  })
})
