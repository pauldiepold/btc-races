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
    payload: { ...event, coachAction: 'registered', disciplines: [sprint] },
    facts: [...EVENT_FACTS, 'Hallo Kim, Lena C. hat dich angemeldet.', '100 m (M30)', 'Mi, 20. Jan. 2027'],
  },
  admin_changed_member_registration: {
    payload: { ...event, coachAction: 'canceled' },
    facts: [...EVENT_FACTS, 'Hallo Kim, Lena C. hat dich abgemeldet.'],
  },
  ladv_registered: {
    payload: { ...event, coachAction: 'reported', disciplines: [sprint, road] },
    facts: [...EVENT_FACTS, 'Hallo Kim, Lena C. hat dich in LADV gemeldet.', '100 m (M30)', '5 km Straße (M30)'],
  },
  ladv_canceled: {
    payload: { ...event, coachAction: 'canceled_and_withdrawn', disciplines: [sprint] },
    facts: [...EVENT_FACTS, 'Hallo Kim, Lena C. hat dich abgemeldet und deine LADV-Meldung zurückgezogen.', '100 m (M30)'],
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
  new_training: { payload: { ...event, eventName: 'Bahntraining', eventType: 'training', eventDate: 'Di, 2. Feb. 2027', eventPeriod: undefined, registrationDeadline: undefined } },
  new_social: { payload: { ...event, eventName: 'Spieleabend', eventType: 'social', eventDate: 'Di, 2. Feb. 2027', eventPeriod: undefined, eventLocation: undefined, registrationDeadline: undefined } },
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
  urgent_ladv_todo: {
    payload: { ...event, registrationDeadline: '20. Januar', action: 'change', person: { name: 'Alex Adam', lines: ['Abmelden: 800 m, Männer', 'Anmelden: 100 m, Männer'] } },
    facts: [...EVENT_FACTS, 'Hallo Kim, die Anmeldung von Alex Adam passt nicht zur Meldung in LADV.', 'Meldeschluss: 20. Januar', 'Abmelden: 800 m, Männer', 'Anmelden: 100 m, Männer'],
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

type Wording = [subject: string | null, pushTitle: string | null, pushBody: string | null]

/** Betreff und Push zu jedem Beispiel, `null` ohne den Kanal. */
const WORDINGS: Record<NotificationType, Wording> = {
  admin_registered_member: ['Du bist angemeldet: Sportfest', 'Du bist angemeldet', 'Lena C. hat dich für „Sportfest“ (1.–3. Feb. 2027) angemeldet: 100 m (M30)'],
  admin_changed_member_registration: ['Du bist abgemeldet: Sportfest', 'Du bist abgemeldet', 'Lena C. hat dich von „Sportfest“ (1.–3. Feb. 2027) abgemeldet.'],
  ladv_registered: ['In LADV gemeldet: Sportfest', 'In LADV gemeldet', 'Lena C. hat dich für „Sportfest“ (1.–3. Feb. 2027) in LADV gemeldet: 100 m (M30), 5 km Straße (M30)'],
  ladv_canceled: ['Abgemeldet, auch in LADV: Sportfest', 'Abgemeldet, auch in LADV', 'Lena C. hat dich von „Sportfest“ (1.–3. Feb. 2027) abgemeldet und deine LADV-Meldung zurückgezogen.'],
  event_canceled: ['Abgesagt: Sportfest', 'Abgesagt: Sportfest (1.–3. Feb. 2027)', 'Der Wettkampf findet nicht statt. Grund: Sturm'],
  event_uncanceled: ['Findet doch statt: Sportfest', 'Findet doch statt: Sportfest', '1.–3. Feb. 2027 · Stadion'],
  event_changed: ['Neue Uhrzeit 18:30: Sportfest', 'Geändert: Sportfest (1.–3. Feb. 2027)', 'Neue Uhrzeit: 18:30 statt 18:00'],
  new_competition: [null, 'Neuer Wettkampf: Sportfest', '1.–3. Feb. 2027 · Stadion\nMeldeschluss: Mi, 20. Jan. 2027'],
  new_training: [null, 'Neues Training: Bahntraining', 'Di, 2. Feb. 2027 · Stadion'],
  new_social: [null, 'Neues Social: Spieleabend', 'Di, 2. Feb. 2027'],
  weekly_overview: ['Neue Events: Sportfest und Spieleabend', null, null],
  reminder_deadline_athlete: [
    'Läufst du wirklich? Meldeschluss 20. Januar: Sportfest', 'Läufst du wirklich? Sportfest (1.–3. Feb. 2027)',
    'Wenn du doch nicht startest, melde dich bitte bis zum 20. Januar ab. Danach zahlt der Verein das Startgeld auch ohne deinen Start. Du startest? Dann musst du nichts tun.',
  ],
  reminder_event: ['Bald geht’s los: Sportfest (1.–3. Feb. 2027)', 'Bald geht’s los: Sportfest', '1.–3. Feb. 2027 · Stadion'],
  daily_ladv_todos: ['1 LADV-Todo, nächster Meldeschluss 20. Januar', '1 LADV-Todo steht an', 'Nächster Meldeschluss 20. Januar: Sportfest'],
  urgent_ladv_todo: ['LADV-Meldung von Alex Adam ändern: Sportfest', 'LADV-Meldung von Alex Adam ändern', 'Sportfest (1.–3. Feb. 2027), Meldeschluss 20. Januar. Abmelden: 800 m, Männer. Anmelden: 100 m, Männer'],
  thread_announcement: ['Ankündigung: Neue Halle', 'Ankündigung: Neue Halle', 'Ab Montag'],
  thread_new_comment: ['Lena C. hat dir geantwortet: Neue Halle', 'Lena C. hat dir geantwortet: Neue Halle', 'Super'],
}

describe('subject and push', () => {
  async function wordingOf(type: NotificationType, payload: Record<string, unknown>, extra?: Partial<NotificationRecipient>): Promise<Wording> {
    const { channels } = channelRules(type)
    const subject = channels.includes('email') ? (await emailFor({ type, payload, recipient: { ...recipient, ...extra } })).subject : null
    if (!channels.includes('push')) return [subject, null, null]
    await sendDelivery({ type, channel: 'push', recipient, actor, payload })
    const { title, body } = sendPush.mock.lastCall![1]
    return [subject, title, body]
  }

  it.each(NOTIFICATION_TYPES)('%s: say what happened', async (type) => {
    const { payload, recipient: extra } = EXAMPLES[type]
    expect(await wordingOf(type, payload, extra)).toEqual(WORDINGS[type])
  })

  it.each<[string, NotificationType, Record<string, unknown>, Wording]>([
    ['a cancellation without a reason', 'event_canceled', { eventType: 'training', reason: undefined }, ['Abgesagt: Sportfest', 'Abgesagt: Sportfest (1.–3. Feb. 2027)', 'Das Training findet nicht statt.']],
    [
      'several changes', 'event_changed',
      { eventPeriod: undefined, changes: [{ field: 'date', label: 'Datum', before: 'Mo, 1. Feb. 2027', after: 'Di, 2. Feb. 2027' }, { field: 'location', label: 'Ort', before: 'Stadion', after: 'Halle' }] },
      ['Neues Datum und neuer Ort: Sportfest', 'Geändert: Sportfest', 'Neues Datum: Di, 2. Feb. 2027 statt Mo, 1. Feb. 2027\nNeuer Ort: Halle statt Stadion'],
    ],
    ['a changed note', 'admin_changed_member_registration', { coachAction: 'note', eventPeriod: undefined }, ['Notiz geändert: Sportfest', 'Notiz geändert', 'Lena C. hat die Notiz zu deiner Anmeldung für „Sportfest“ geändert.']],
    ['a new event without any details', 'new_social', { eventType: 'social', eventDate: undefined, eventLocation: undefined, registrationDeadline: undefined }, [null, 'Neues Social: Sportfest', 'Noch ohne Termin.']],
  ])('%s', async (_, type, changes, expected) => {
    expect(await wordingOf(type, { ...event, ...changes })).toEqual(expected)
  })

  it('a comment names person and thread', async () => {
    expect(await wordingOf('thread_new_comment', { ...EXAMPLES.thread_new_comment.payload, isReply: undefined }))
      .toEqual(['Neuer Kommentar von Lena C.: Neue Halle', 'Lena C. in „Neue Halle“', 'Super'])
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
    ['admin_registered_member', 'Ein Coach hat dich angemeldet.', 'Ein Coach hat dich für „Sportfest“ (1.–3. Feb. 2027) angemeldet: 100 m (M30)'],
    ['admin_changed_member_registration', 'Ein Coach hat dich abgemeldet.', 'Ein Coach hat dich von „Sportfest“ (1.–3. Feb. 2027) abgemeldet.'],
    ['ladv_registered', 'Ein Coach hat dich in LADV gemeldet.', 'Ein Coach hat dich für „Sportfest“ (1.–3. Feb. 2027) in LADV gemeldet: 100 m (M30), 5 km Straße (M30)'],
    ['ladv_canceled', 'Ein Coach hat dich abgemeldet und deine LADV-Meldung zurückgezogen.', 'Ein Coach hat dich von „Sportfest“ (1.–3. Feb. 2027) abgemeldet und deine LADV-Meldung zurückgezogen.'],
    ['event_uncanceled', 'Ein Coach hat die Absage zurückgenommen.', '1.–3. Feb. 2027 · Stadion'],
    ['thread_announcement', 'Ankündigung von einem Mitglied', 'Ab Montag'],
  ] as const)('%s: names a neutral person instead', async (type, email, push) => {
    const { payload } = EXAMPLES[type]
    expect((await emailFor({ type, payload, actor: undefined })).text).toContain(email)
    expect((await pushFor(type, payload)).body).toBe(push)
  })

  it.each([
    ['event_canceled', 'ladv', 'Hallo Kim, laut LADV wurde der Wettkampf abgesagt.'],
    ['event_canceled', 'competition', 'Hallo Kim, der Wettkampf wurde abgesagt.'],
    ['event_canceled', 'training', 'Hallo Kim, das Training wurde abgesagt.'],
    ['event_changed', 'ladv_external', 'Hallo Kim, laut LADV gibt es Änderungen.'],
    ['event_changed', 'training', 'Hallo Kim, das Training wurde geändert.'],
  ] as const)('%s of type %s: names LADV only for events from there', async (type, eventType, intro) => {
    const { text } = await emailFor({ type, payload: { ...EXAMPLES[type].payload, eventType }, actor: undefined })
    expect(text!.replace(/\s+/g, ' ')).toContain(intro)
  })

  it('name a neutral person in subjects and push titles, too', async () => {
    const reply = EXAMPLES.thread_new_comment.payload
    const comment = { ...reply, isReply: undefined }
    const subject = async (type: NotificationType, payload: Record<string, unknown>) => (await emailFor({ type, payload, actor: undefined })).subject

    expect(await subject('thread_new_comment', comment)).toBe('Neuer Kommentar von einem Mitglied: Neue Halle')
    expect(await subject('thread_new_comment', reply)).toBe('Ein Mitglied hat dir geantwortet: Neue Halle')
    expect((await pushFor('thread_new_comment', comment)).title).toBe('Ein Mitglied in „Neue Halle“')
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
    expect(sendPush.mock.lastCall!.slice(0, 2)).toEqual([recipient.userId, { title: 'Abgesagt: Sportfest', body: 'Der Wettkampf findet nicht statt.', url: 'http://test.local/abc' }])
  })

  it('show disciplines stored as plain labels, without the LADV status', async () => {
    const registered = await emailFor({ type: 'admin_registered_member', payload: { ...oldEvent, disciplines: ['100 m (M30)'] } })
    expect(registered.text).toMatch(/Disziplin\s+100 m \(M30\)/)
    expect(registered.text).not.toContain('LADV gemeldet')
  })

  it('stack comments that lack the thread', async () => {
    const { threadId, commentId, ...payload } = EXAMPLES.thread_new_comment.payload as Record<string, unknown>
    await sendDelivery({ type: 'thread_new_comment', channel: 'push', recipient, actor, payload })
    expect(sendPush.mock.lastCall![1]).not.toHaveProperty('tag')
  })

  it('say in general that a coach changed the registration, or what the type alone tells', async () => {
    for (const [type, subject, sentence] of [
      ['admin_changed_member_registration', 'Anmeldung geändert: Sportfest', 'Lena C. hat deine Anmeldung geändert.'],
      ['admin_registered_member', 'Du bist angemeldet: Sportfest', 'Lena C. hat dich angemeldet.'],
      ['ladv_registered', 'In LADV gemeldet: Sportfest', 'Lena C. hat dich in LADV gemeldet.'],
      ['ladv_canceled', 'LADV-Meldung zurückgezogen: Sportfest', 'Lena C. hat deine LADV-Meldung zurückgezogen.'],
    ] as const) {
      const mail = await emailFor({ type, payload: { ...oldEvent, disciplines: [] } })
      expect(mail.subject).toBe(subject)
      expect(mail.text!.replace(/\s+/g, ' ')).toContain(sentence)
    }
  })

  it('leave out disciplines they do not have', async () => {
    expect((await emailFor({ type: 'ladv_canceled', payload: oldEvent })).text).toContain('Sportfest')
  })
})
