import { describe, expect, it } from 'vitest'
import type { NotificationDeliveryItem } from '~~/shared/types/notifications'
import { channelResults, deliveryStatusLabel, groupDeliveryFailures, groupRecipients, retryLabel } from '~~/shared/utils/notification/notification-job-details'

let recipientId = 0

function delivery(changes: Partial<NotificationDeliveryItem> = {}): NotificationDeliveryItem {
  return { channel: 'email', recipientId: ++recipientId, recipientName: 'Clara Neuhaus', status: 'sent', error: null, sentAt: null, ...changes }
}

const failed = (recipientName: string, error: string | null, changes: Partial<NotificationDeliveryItem> = {}) =>
  delivery({ recipientName, status: 'failed', error, ...changes })

/** Wie der E-Mail-Dienst ablehnt. Die Wartezeit im Text ist jedes Mal eine andere. */
const tooMany = (seconds: number) => `Azure Email API error: 429 Too Many Requests - {"error":{"code":"TooManyRequests","message":"Please try again after ${seconds} seconds."}}`
const withoutPush = (userId: number) => `sendPushToUser called for userId ${userId} without active subscriptions`

describe('groupDeliveryFailures', () => {
  const summary = (deliveries: NotificationDeliveryItem[]) => groupDeliveryFailures(deliveries)
    .map(({ reason, errors, deliveries }) => ({ reason, errors, names: deliveries.map(d => d.recipientName) }))

  it('puts everyone rejected for too many emails under one reason and keeps the original texts', () => {
    expect(summary([failed('Clara', tooMany(12)), delivery(), failed('Finn', tooMany(40)), failed('Nele', tooMany(12))])).toEqual([{
      reason: 'Zu viele E-Mails auf einmal, der Anbieter hat abgelehnt',
      errors: [tooMany(12), tooMany(40)],
      names: ['Clara', 'Finn', 'Nele'],
    }])
  })

  it('explains that a member has no active push subscription left', () => {
    expect(summary([failed('Clara', withoutPush(4), { channel: 'push' }), failed('Finn', withoutPush(429), { channel: 'push' })])).toEqual([{
      reason: 'Gerät hat Push abgeschaltet',
      errors: [withoutPush(4), withoutPush(429)],
      names: ['Clara', 'Finn'],
    }])
  })

  it('shows only the original text of unknown errors, one group per text', () => {
    const badRequest = 'Azure Email API error: 400 Bad Request - {"traceId":"429 "}'
    const pushLimit = 'Push failed: 429 Too Many Requests'
    expect(summary([failed('Clara', badRequest), failed('Finn', pushLimit, { channel: 'push' }), failed('Nele', badRequest), failed('Luca', null)])).toEqual([
      { reason: null, errors: [badRequest], names: ['Clara', 'Nele'] },
      { reason: null, errors: [pushLimit], names: ['Finn'] },
      { reason: null, errors: [], names: ['Luca'] },
    ])
  })

  it('leaves out what the queue still retries on its own and who was skipped', () => {
    expect(summary([delivery({ status: 'pending', error: tooMany(1) }), delivery({ status: 'skipped', error: 'inactive member' })])).toEqual([])
  })
})

describe('channelResults', () => {
  const many = (count: number, changes: Partial<NotificationDeliveryItem>) => Array.from({ length: count }, () => delivery(changes))

  it('counts per channel what arrived, push first', () => {
    expect(channelResults([...many(8, {}), ...many(4, { status: 'failed' }), ...many(12, { channel: 'push' })])).toEqual([
      { channel: 'push', sent: 12, total: 12, state: 'sent', notes: [] },
      { channel: 'email', sent: 8, total: 12, state: 'failed', notes: [] },
    ])
  })

  it('leaves out a channel without deliveries', () => {
    expect(channelResults(many(1, {})).map(({ channel }) => channel)).toEqual(['email'])
    expect(channelResults([])).toEqual([])
  })

  it('does not treat skipped deliveries as failures', () => {
    expect(channelResults([...many(11, {}), ...many(1, { status: 'skipped' })])).toMatchObject([{ sent: 11, total: 12, state: 'sent', notes: ['1 übersprungen'] }])
    expect(channelResults(many(2, { status: 'skipped' }))).toMatchObject([{ sent: 0, total: 2, state: 'skipped', notes: ['2 übersprungen'] }])
  })

  it('names what still waits, failures go first', () => {
    expect(channelResults([...many(3, {}), ...many(1, { status: 'pending' })])).toMatchObject([{ sent: 3, total: 4, state: 'waiting', notes: ['1 wartet'] }])
    expect(channelResults([...many(2, { status: 'pending' }), ...many(1, { status: 'failed' }), ...many(1, { status: 'skipped' })]))
      .toMatchObject([{ sent: 0, total: 4, state: 'failed', notes: ['2 warten', '1 übersprungen'] }])
  })
})

describe('deliveryStatusLabel', () => {
  it('says why a delivery was skipped', () => {
    expect(deliveryStatusLabel({ status: 'skipped', error: 'inactive member' })).toBe('übersprungen, weil inaktiv')
    expect(deliveryStatusLabel({ status: 'skipped', error: 'no push device left' })).toBe('übersprungen, weil kein Gerät mehr erreichbar war')
    expect(deliveryStatusLabel({ status: 'skipped', error: 'retired notification type' })).toBe('übersprungen, weil es diese Nachricht nicht mehr gibt')
  })

  it('does not guess a reason it does not know', () => {
    expect(deliveryStatusLabel({ status: 'skipped', error: null })).toBe('übersprungen')
    expect(deliveryStatusLabel({ status: 'skipped', error: 'some new reason' })).toBe('übersprungen')
  })

  it('names the other states', () => {
    expect(deliveryStatusLabel({ status: 'sent', error: null })).toBe('verschickt')
    expect(deliveryStatusLabel({ status: 'pending', error: 'provider down' })).toBe('wartet')
  })
})

describe('groupRecipients', () => {
  it('lists every person once by name, with all their deliveries', () => {
    const [mail, push] = [delivery({ recipientId: 501, recipientName: 'Öykü Sommer' }), delivery({ recipientId: 501, recipientName: 'Öykü Sommer', channel: 'push' })]
    const other = delivery({ recipientId: 502, recipientName: 'Zoe Reimers' })
    const namesake = delivery({ recipientId: 503, recipientName: 'Öykü Sommer' })

    expect(groupRecipients([other, mail, namesake, push])).toEqual([
      { id: 501, name: 'Öykü Sommer', deliveries: [mail, push] },
      { id: 503, name: 'Öykü Sommer', deliveries: [namesake] },
      { id: 502, name: 'Zoe Reimers', deliveries: [other] },
    ])
  })
})

describe('retryLabel', () => {
  it('counts the people it reaches, not the deliveries', () => {
    const deliveries = [
      failed('Clara', 'x', { recipientId: 601 }),
      failed('Clara', 'x', { recipientId: 601, channel: 'push' }),
      failed('Finn', 'x', { recipientId: 602 }),
      delivery(),
    ]
    expect(retryLabel({ status: 'done', deliveries })).toBe('An 2 erneut senden')
    expect(retryLabel({ status: 'processing', deliveries })).toBe('An 2 erneut senden')
  })

  it('offers to send again when it failed before there were any deliveries', () => {
    expect(retryLabel({ status: 'failed', deliveries: [] })).toBe('Erneut senden')
  })

  it('offers nothing without a final failure', () => {
    expect(retryLabel({ status: 'done', deliveries: [delivery(), delivery({ status: 'skipped' })] })).toBeNull()
    expect(retryLabel({ status: 'processing', deliveries: [delivery({ status: 'pending', error: 'x' })] })).toBeNull()
    expect(retryLabel({ status: 'pending', deliveries: [] })).toBeNull()
  })
})
