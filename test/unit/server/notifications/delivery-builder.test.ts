import { describe, expect, it } from 'vitest'
import { buildDeliveryTasks } from '../../../../server/notifications/delivery-builder'
import type { NotificationRecipient } from '../../../../server/notifications/recipients'

const recipient = (userId: number): NotificationRecipient => ({ userId, email: `user${userId}@example.com` })

const noPrefs = new Map()

describe('buildDeliveryTasks – inaktive Mitglieder', () => {
  it('erstellt keine Tasks für einen inaktiven Recipient', () => {
    const tasks = buildDeliveryTasks(
      'new_competition',
      [recipient(1)],
      noPrefs,
      new Set([1]), // Push-Subscription vorhanden
      new Set<number>(), // activeUserIds leer → Recipient 1 ist inaktiv
    )
    expect(tasks).toHaveLength(0)
  })

  it('filtert nur inaktive Recipients heraus, aktive bleiben', () => {
    const tasks = buildDeliveryTasks(
      'new_competition',
      [recipient(1), recipient(2)],
      noPrefs,
      new Set([1, 2]),
      new Set([2]), // nur Recipient 2 ist aktiv
    )
    expect(tasks).toEqual([{ recipient: recipient(2), channel: 'push' }])
  })
})
