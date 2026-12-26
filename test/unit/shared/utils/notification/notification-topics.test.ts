import { describe, expect, it } from 'vitest'
import { getNotificationDefinition, NOTIFICATION_TYPES } from '~~/server/notifications/registry'
import type { NotificationChannel, NotificationPreferenceEntry, NotificationType } from '~~/shared/types/notifications'
import { activeChannelsLabel, NOTIFICATION_TOPIC_GROUPS, notificationTopicStates, withTopicChannel, withUnsavedSwitches } from '~~/shared/utils/notification/notification-topics'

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

  it.each(topics)('has the same mandatory channels for all types of "$title"', ({ types }) => {
    for (const channel of ['push', 'email'] as const) {
      expect(new Set(types.map(type => getNotificationDefinition(type).defaults[channel].mandatory)).size).toBe(1)
    }
  })
})

function entry(type: NotificationType, push: boolean, email: boolean, mandatory: NotificationChannel[] = []): NotificationPreferenceEntry {
  return {
    type,
    push: { enabled: push, mandatory: mandatory.includes('push') },
    email: { enabled: email, mandatory: mandatory.includes('email') },
  }
}

describe('notificationTopicStates', () => {
  it('shows only topics the server sent settings for', () => {
    const groups = notificationTopicStates([entry('new_event', true, false), entry('event_changed', true, true)])
    expect(groups.map(group => [group.title, group.topics.map(topic => topic.title)])).toEqual([
      ['Aus dem Verein', ['Neue Events']],
      ['Zu deinen Anmeldungen', ['Terminänderungen']],
    ])
  })

  it('counts a channel as on only when it is on for all types of the topic', () => {
    const [group] = notificationTopicStates([
      entry('reminder_deadline_athlete', true, true),
      entry('reminder_event', false, true),
    ])
    expect(group!.topics[0]).toMatchObject({
      title: 'Erinnerungen',
      push: { enabled: false, mandatory: false },
      email: { enabled: true, mandatory: false },
    })
  })

  it('marks mandatory channels', () => {
    const [group] = notificationTopicStates([
      entry('event_canceled', false, true, ['email']),
      entry('event_uncanceled', false, true, ['email']),
    ])
    expect(group!.topics[0]).toMatchObject({
      push: { enabled: false, mandatory: false },
      email: { enabled: true, mandatory: true },
    })
  })
})

describe('withTopicChannel', () => {
  it('sets the channel for all types of the topic and leaves everything else alone', () => {
    const before = [
      entry('reminder_deadline_athlete', true, true),
      entry('reminder_event', false, true),
      entry('new_event', true, false),
    ]
    const after = withTopicChannel(before, ['reminder_deadline_athlete', 'reminder_event'], 'push', () => false)
    expect(after).toEqual([
      entry('reminder_deadline_athlete', false, true),
      entry('reminder_event', false, true),
      entry('new_event', true, false),
    ])
    expect(before[0]!.push.enabled).toBe(true)
  })
})

describe('withUnsavedSwitches', () => {
  const groups = notificationTopicStates([
    entry('new_event', true, false),
    entry('event_canceled', true, true, ['email']),
  ])

  it('shows an unsaved switch in its new position and leaves everything else alone', () => {
    const shown = withUnsavedSwitches(groups, (topic, channel) =>
      topic.title === 'Neue Events' && channel === 'push' ? false : undefined)
    expect(shown.map(group => group.topics.map(({ title, push, email }) => [title, push, email]))).toEqual([
      [['Neue Events', { enabled: false, mandatory: false }, { enabled: false, mandatory: false }]],
      [['Absagen', { enabled: true, mandatory: false }, { enabled: true, mandatory: true }]],
    ])
    expect(groups[0]!.topics[0]!.push.enabled).toBe(true)
  })

  it('shows what is stored when nothing is unsaved', () => {
    expect(withUnsavedSwitches(groups, () => undefined)).toEqual(groups)
  })
})

describe('activeChannelsLabel', () => {
  it.each([
    [true, true, 'Push, E-Mail'],
    [true, false, 'Push'],
    [false, true, 'E-Mail'],
    [false, false, 'Aus'],
  ])('push %s, email %s: %s', (push, email, label) => {
    expect(activeChannelsLabel(entry('new_event', push, email))).toBe(label)
  })
})
