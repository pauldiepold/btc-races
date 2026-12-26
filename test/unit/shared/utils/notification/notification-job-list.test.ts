import { describe, expect, it } from 'vitest'
import type { NotificationJobListItem, NotificationSummary } from '~~/shared/types/notifications'
import {
  groupNotificationJobs,
  notificationFailuresLabel,
  notificationJobDetails,
  notificationJobStates,
  waitingJobsHint,
} from '~~/shared/utils/notification/notification-job-list'

// 00:30 Uhr am 24. Dezember in Berlin, in UTC noch der 23.
const NOW = new Date('2026-12-23T23:30:00Z')

function job(changes: Partial<NotificationJobListItem> = {}): NotificationJobListItem {
  return {
    id: 1,
    type: 'new_training',
    status: 'done',
    createdAt: '2026-12-23T23:10:00Z',
    subject: 'Bahntraining',
    recipientCount: 12,
    deliveryCount: 24,
    failedCount: 0,
    ...changes,
  }
}

describe('groupNotificationJobs', () => {
  it('groups by calendar day in Berlin and keeps the order', () => {
    const jobs = [
      job({ id: 5, createdAt: '2026-12-23T23:10:00Z' }),
      job({ id: 4, createdAt: '2026-12-23T22:50:00Z' }),
      job({ id: 3, createdAt: '2026-12-22T23:10:00Z' }),
      job({ id: 2, createdAt: '2026-12-21T10:00:00Z' }),
      job({ id: 1, createdAt: '2025-12-31T10:00:00Z' }),
    ]
    expect(groupNotificationJobs(jobs, NOW).map(({ label, jobs }) => [label, jobs.map(({ id }) => id)])).toEqual([
      ['Heute', [5]],
      ['Gestern', [4, 3]],
      ['Mo, 21. Dez.', [2]],
      ['Mi, 31. Dez. 2025', [1]],
    ])
  })
})

describe('notificationJobDetails', () => {
  it.each([
    ['event or post and people', {}, 'Bahntraining · an 12'],
    ['no people yet while it waits', { status: 'pending', recipientCount: 0, deliveryCount: 0 }, 'Bahntraining'],
    ['nobody wanted it', { recipientCount: 0, deliveryCount: 0 }, 'Bahntraining · an 0'],
    ['failed before it knew its people', { status: 'failed', recipientCount: 0, deliveryCount: 0 }, 'Bahntraining'],
    ['no name', { subject: null }, 'an 12'],
  ] as const)('%s', (_, changes, expected) => {
    expect(notificationJobDetails(job(changes))).toBe(expected)
  })
})

describe('notificationJobStates', () => {
  it.each<[string, Partial<NotificationJobListItem>, string[]]>([
    ['nothing when all went well', {}, []],
    ['waiting for the queue', { status: 'pending' }, ['Wartet auf den Versand']],
    ['half way through', { status: 'processing' }, ['Wartet auf den Versand']],
    ['single failures in a finished job', { failedCount: 4 }, ['4 von 24 fehlgeschlagen']],
    ['failed without deliveries', { status: 'failed', recipientCount: 0, deliveryCount: 0 }, ['Nicht verschickt']],
    ['every delivery failed', { status: 'failed', failedCount: 24 }, ['24 von 24 fehlgeschlagen']],
    ['both at once', { status: 'processing', failedCount: 1 }, ['Wartet auf den Versand', '1 von 24 fehlgeschlagen']],
  ])('%s', (_, changes, expected) => {
    expect(notificationJobStates(job(changes)).map(({ text }) => text)).toEqual(expected)
  })
})

describe('waitingJobsHint', () => {
  it('says how many wait and when they go out', () => {
    expect(waitingJobsHint(1, true)).toEqual({ title: '1 Nachricht wartet', description: 'Geht in höchstens einer Minute raus' })
    expect(waitingJobsHint(3, false)).toEqual({ title: '3 Nachrichten warten', description: 'Gehen in höchstens einer Stunde raus' })
  })
})

describe('notificationFailuresLabel', () => {
  const failures = (changes: Partial<NotificationSummary['recentFailures']>) =>
    notificationFailuresLabel({ email: 0, push: 0, unsent: 0, ...changes })

  it.each<[Partial<NotificationSummary['recentFailures']>, string | null]>([
    [{}, null],
    [{ email: 1 }, '1 E-Mail fehlgeschlagen'],
    [{ email: 4 }, '4 E-Mails fehlgeschlagen'],
    [{ push: 2 }, '2 Push fehlgeschlagen'],
    [{ email: 4, push: 1 }, '4 E-Mails und 1 Push fehlgeschlagen'],
    [{ unsent: 1 }, '1 Nachricht nicht verschickt'],
    [{ push: 1, unsent: 2 }, '1 Push fehlgeschlagen, 2 Nachrichten nicht verschickt'],
  ])('%o', (changes, expected) => {
    expect(failures(changes)).toBe(expected)
  })
})
