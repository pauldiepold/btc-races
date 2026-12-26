import { describe, expect, it } from 'vitest'
import { getNotificationDefinition, NOTIFICATION_TYPES } from '~~/server/notifications/registry'
import type { NotificationPreferenceEntry, NotificationType } from '~~/shared/types/notifications'
import { activeChannelsLabel, channelDescriptions, emailsMovedToPush, NOTIFICATION_TOPIC_GROUPS, notificationTopicStates, withTopicChannel, withUnsavedSwitches } from '~~/shared/utils/notification/notification-topics'

const topics = NOTIFICATION_TOPIC_GROUPS.flatMap(group => group.topics)

describe('notification topics and the registry', () => {
  it('puts every notification type into exactly one topic, except the weekly overview, which follows the three topics for new events', () => {
    expect([...topics.flatMap(topic => topic.types), 'weekly_overview'].sort()).toEqual([...NOTIFICATION_TYPES].sort())
  })

  // Schalter und Fehler merken sich ihr Thema am Titel.
  it('gives every topic its own title', () => {
    expect(new Set(topics.map(topic => topic.title)).size).toBe(topics.length)
  })

  it('keeps admin types and member types in separate groups', () => {
    for (const group of NOTIFICATION_TOPIC_GROUPS) {
      for (const type of group.topics.flatMap(topic => topic.types)) {
        expect(getNotificationDefinition(type).meta.coachOnly, type).toBe(group.title === 'Für Coaches')
      }
    }
  })

  // Sonst gäbe es für das Thema keinen gemeinsamen Stand.
  it.each(topics)('has the same level for all types of "$title"', ({ types }) => {
    expect(new Set(types.map(type => getNotificationDefinition(type).level)).size).toBe(1)
  })
})

type Mark = 'mandatory' | 'replacesPush'

/** `emailMark`: E-Mail ist Pflicht oder nur Ersatz für Push. */
function entry(type: NotificationType, push: boolean, email: boolean, emailMark?: Mark): NotificationPreferenceEntry {
  return {
    type,
    push: { enabled: push, mandatory: false, replacesPush: false },
    email: { enabled: email, mandatory: emailMark === 'mandatory', replacesPush: emailMark === 'replacesPush' },
  }
}

describe('notificationTopicStates', () => {
  it('shows only topics the server sent settings for', () => {
    const groups = notificationTopicStates([entry('new_competition', true, false), entry('event_changed', true, true)])
    expect(groups.map(group => [group.title, group.topics.map(topic => topic.title)])).toEqual([
      ['Aus dem Verein', ['Neue Wettkämpfe']],
      ['Zu deinen Anmeldungen', ['Absagen und Terminänderungen']],
    ])
  })

  // Möglich, seit frühere Einzelthemen zusammengelegt sind. „Aus“ hieße, dass gar nichts kommt.
  it('counts a channel as on as soon as it is on for one type of the topic', () => {
    const [group] = notificationTopicStates([
      entry('event_canceled', false, true, 'mandatory'),
      entry('event_changed', true, true, 'mandatory'),
    ])
    expect(group!.topics[0]).toMatchObject({
      push: { enabled: true, mandatory: false },
      email: { enabled: true, mandatory: true },
    })
  })

  it('says that email only replaces push, unless the member chose email for one of the types', () => {
    const emailOf = (...entries: NotificationPreferenceEntry[]) => notificationTopicStates(entries)[0]!.topics[0]!.email

    expect(emailOf(entry('ladv_registered', true, true, 'replacesPush'), entry('ladv_canceled', true, true, 'replacesPush')))
      .toEqual({ enabled: true, mandatory: false, replacesPush: true })
    expect(emailOf(entry('ladv_registered', true, false), entry('ladv_canceled', true, true, 'replacesPush')))
      .toEqual({ enabled: true, mandatory: false, replacesPush: true })
    expect(emailOf(entry('ladv_registered', true, true), entry('ladv_canceled', true, true, 'replacesPush')))
      .toEqual({ enabled: true, mandatory: false, replacesPush: false })
  })

  it('leaves out a channel the topic does not have, also with an unsaved switch', () => {
    const { type, push } = entry('new_training', true, false)
    const groups = notificationTopicStates([{ type, push }])
    expect(groups[0]!.topics[0]).toMatchObject({ title: 'Neue Trainings', push: { enabled: true } })
    expect(groups[0]!.topics[0]!.email).toBeUndefined()

    const [shown] = withUnsavedSwitches(groups, () => false)
    expect(shown!.topics[0]).toMatchObject({ push: { enabled: false } })
    expect(shown!.topics[0]!.email).toBeUndefined()
    expect(activeChannelsLabel(shown!.topics[0]!, true)).toBe('Aus')
  })
})

describe('withTopicChannel', () => {
  it('takes over one channel of the topic and leaves everything else alone', () => {
    const before = [
      entry('ladv_registered', true, true, 'replacesPush'),
      entry('ladv_canceled', true, true, 'replacesPush'),
      entry('thread_new_comment', true, false),
    ]
    const saved = [
      entry('ladv_registered', false, false),
      entry('ladv_canceled', false, false),
      entry('thread_new_comment', false, true),
    ]
    expect(withTopicChannel(before, ['ladv_registered', 'ladv_canceled'], 'email', saved)).toEqual([
      entry('ladv_registered', true, false),
      entry('ladv_canceled', true, false),
      entry('thread_new_comment', true, false),
    ])
    expect(before[0]!.email?.enabled).toBe(true)
  })
})

describe('withUnsavedSwitches', () => {
  const groups = notificationTopicStates([
    entry('thread_new_comment', true, false),
    entry('reminder_event', true, true, 'replacesPush'),
  ])

  it('shows an unsaved switch in its new position and leaves everything else alone', () => {
    const shown = withUnsavedSwitches(groups, (topic, channel) =>
      topic.title === 'Kommentare' && channel === 'push' ? false : undefined)
    expect(shown[0]!.topics[0]).toMatchObject({ push: { enabled: false }, email: groups[0]!.topics[0]!.email })
    expect(shown[1]).toEqual(groups[1])
    expect(groups[0]!.topics[0]!.push?.enabled).toBe(true)
  })

  it('treats a switched email as an own choice, no longer as a replacement for push', () => {
    const shown = withUnsavedSwitches(groups, (_, channel) => channel === 'email' ? true : undefined)
    expect(shown[1]!.topics[0]!.email).toEqual({ enabled: true, mandatory: false, replacesPush: false })
  })

  it('shows what is stored when nothing is unsaved', () => {
    expect(withUnsavedSwitches(groups, () => undefined)).toEqual(groups)
  })
})

describe('activeChannelsLabel', () => {
  it.each([
    [true, true, true, 'Push, E-Mail'],
    [true, false, true, 'Push'],
    [false, true, true, 'E-Mail'],
    [false, false, true, 'Aus'],
    // Ohne Gerät kommt kein Push, auch wenn der Schalter an ist.
    [true, true, false, 'E-Mail'],
    [true, false, false, 'Aus'],
  ])('push %s, email %s, device %s: %s', (push, email, hasPushDevice, label) => {
    expect(activeChannelsLabel(entry('thread_new_comment', push, email), hasPushDevice)).toBe(label)
  })
})

describe('channelDescriptions', () => {
  const push = (hasPushDevice: boolean, thisDevice: boolean | undefined) =>
    channelDescriptions(entry('reminder_event', true, false), { hasPushDevice, thisDevice }).push

  it('says that push needs a device first', () => {
    expect(push(false, undefined)).toBe('Du hast noch kein Gerät mit Push verbunden')
    expect(push(false, false)).toBe('Du hast noch kein Gerät mit Push verbunden')
  })

  it('says that push reaches another device, but not this one', () => {
    expect(push(true, false)).toBe('Auf diesem Gerät ist Push aus')
  })

  it('says nothing about push when it arrives here or the browser has not answered yet', () => {
    expect(push(true, true)).toBeUndefined()
    expect(push(true, undefined)).toBeUndefined()
  })

  it('explains email only while it replaces push', () => {
    const email = (...states: Parameters<typeof entry>) => channelDescriptions(entry(...states), { hasPushDevice: false, thisDevice: false }).email
    expect(email('reminder_event', true, true, 'replacesPush')).toBe('An, solange du kein Gerät mit Push verbunden hast')
    expect(email('reminder_event', true, true)).toBeUndefined()
    expect(email('reminder_event', true, false)).toBeUndefined()
  })

  it('says that email means the weekly overview, on or off', () => {
    const email = (enabled: boolean, replacesPush: boolean) => {
      const [group] = notificationTopicStates([{ type: 'new_competition', email: { enabled, mandatory: false, replacesPush, weekly: true } }])
      return channelDescriptions(group!.topics[0]!, { hasPushDevice: false, thisDevice: false }).email
    }
    expect(email(true, true)).toBe('Als Wochenübersicht am Sonntag, solange du kein Gerät mit Push verbunden hast')
    expect(email(true, false)).toBe('Als Wochenübersicht am Sonntag')
    expect(email(false, false)).toBe('Als Wochenübersicht am Sonntag')
  })
})

describe('emailsMovedToPush', () => {
  const settings = (hasPushDevice: boolean, ...preferences: NotificationPreferenceEntry[]) => ({ hasPushDevice, preferences })
  const withoutDevice = settings(false, entry('reminder_event', true, true, 'replacesPush'))

  it('is true once the first device takes over from email', () => {
    expect(emailsMovedToPush(withoutDevice, settings(true, entry('reminder_event', true, false)))).toBe(true)
  })

  it('does not count the weekly overview, it is no personal message', () => {
    const weekly = (enabled: boolean): NotificationPreferenceEntry => ({
      ...entry('new_competition', true, false),
      email: { enabled, mandatory: false, replacesPush: enabled, weekly: true },
    })
    expect(emailsMovedToPush(settings(false, weekly(true)), settings(true, weekly(false)))).toBe(false)
  })

  it('is false when nothing changed or a device was disconnected', () => {
    expect(emailsMovedToPush(withoutDevice, withoutDevice)).toBe(false)
    expect(emailsMovedToPush(settings(true, entry('reminder_event', true, false)), withoutDevice)).toBe(false)
  })

  it('is false when the member decided about email or push', () => {
    expect(emailsMovedToPush(settings(false, entry('reminder_event', true, true)), settings(true, entry('reminder_event', true, true)))).toBe(false)
    expect(emailsMovedToPush(settings(false, entry('reminder_event', false, true, 'replacesPush')), settings(true, entry('reminder_event', false, false)))).toBe(false)
  })
})
