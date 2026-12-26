import { describe, expect, it } from 'vitest'
import { getNotificationDefinition, NOTIFICATION_TYPES } from '~~/server/notifications/registry'
import type { NotificationPreferenceEntry, NotificationType } from '~~/shared/types/notifications'
import { activeChannelsLabel, emailsMovedToPush, NOTIFICATION_TOPIC_GROUPS, notificationTopicStates, withTopicChannel, withUnsavedSwitches } from '~~/shared/utils/notification/notification-topics'

const topics = NOTIFICATION_TOPIC_GROUPS.flatMap(group => group.topics)

describe('notification topics and the registry', () => {
  it('puts every notification type into exactly one topic', () => {
    expect(topics.flatMap(topic => topic.types).sort()).toEqual([...NOTIFICATION_TYPES].sort())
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
    const groups = notificationTopicStates([entry('new_event', true, false), entry('event_changed', true, true)])
    expect(groups.map(group => [group.title, group.topics.map(topic => topic.title)])).toEqual([
      ['Aus dem Verein', ['Neue Events']],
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
})

describe('withTopicChannel', () => {
  it('takes over one channel of the topic and leaves everything else alone', () => {
    const before = [
      entry('ladv_registered', true, true, 'replacesPush'),
      entry('ladv_canceled', true, true, 'replacesPush'),
      entry('new_event', true, false),
    ]
    const saved = [
      entry('ladv_registered', false, false),
      entry('ladv_canceled', false, false),
      entry('new_event', false, true),
    ]
    expect(withTopicChannel(before, ['ladv_registered', 'ladv_canceled'], 'email', saved)).toEqual([
      entry('ladv_registered', true, false),
      entry('ladv_canceled', true, false),
      entry('new_event', true, false),
    ])
    expect(before[0]!.email.enabled).toBe(true)
  })
})

describe('withUnsavedSwitches', () => {
  const groups = notificationTopicStates([
    entry('new_event', true, false),
    entry('reminder_event', true, true, 'replacesPush'),
  ])

  it('shows an unsaved switch in its new position and leaves everything else alone', () => {
    const shown = withUnsavedSwitches(groups, (topic, channel) =>
      topic.title === 'Neue Events' && channel === 'push' ? false : undefined)
    expect(shown[0]!.topics[0]).toMatchObject({ push: { enabled: false }, email: groups[0]!.topics[0]!.email })
    expect(shown[1]).toEqual(groups[1])
    expect(groups[0]!.topics[0]!.push.enabled).toBe(true)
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
    expect(activeChannelsLabel(entry('new_event', push, email), hasPushDevice)).toBe(label)
  })
})

describe('emailsMovedToPush', () => {
  const settings = (hasPushDevice: boolean, ...preferences: NotificationPreferenceEntry[]) => ({ hasPushDevice, preferences })
  const withoutDevice = settings(false, entry('reminder_event', true, true, 'replacesPush'))

  it('is true once the first device takes over from email', () => {
    expect(emailsMovedToPush(withoutDevice, settings(true, entry('reminder_event', true, false)))).toBe(true)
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
