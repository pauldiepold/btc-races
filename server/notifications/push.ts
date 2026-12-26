import { eq, inArray } from 'drizzle-orm'
import { buildPushPayload } from '@block65/webcrypto-web-push'
import type { PushSubscription, VapidKeys } from '@block65/webcrypto-web-push'
import * as schema from '~~/server/db/schema'
import type { PushNotificationPayload } from '~~/shared/types/notifications'
import type { NotifyDb } from './service'

export interface PushPayload extends PushNotificationPayload {
  icon?: string
}

/** Das Mitglied hat kein erreichbares Gerät mehr. Ein neuer Versuch hilft nicht, `processQueue` überspringt die Zustellung. */
export class NoPushDeviceError extends Error {
  constructor(userId: number) {
    super(`no push device left for user ${userId}`)
    this.name = 'NoPushDeviceError'
  }
}

function getVapidKeys(): VapidKeys {
  const config = useRuntimeConfig()
  return {
    subject: config.vapidSubject,
    publicKey: config.public.vapidPublicKey,
    privateKey: config.vapidPrivateKey,
  }
}

function toWebPushSubscription(row: {
  endpoint: string
  keysAuth: string
  keysP256dh: string
}): PushSubscription {
  return {
    endpoint: row.endpoint,
    expirationTime: null,
    keys: {
      auth: row.keysAuth,
      p256dh: row.keysP256dh,
    },
  }
}

/**
 * Sendet eine Push-Notification an eine einzelne Subscription.
 * Bei HTTP 404 oder 410 ist sie abgelaufen und wird aus der DB gelöscht. Wirft bei allen anderen Fehlern.
 */
async function sendPush(
  db: NotifyDb,
  subscriptionRow: { id: number, endpoint: string, keysAuth: string, keysP256dh: string },
  payload: PushPayload,
): Promise<'sent' | 'expired'> {
  const vapid = getVapidKeys()
  const subscription = toWebPushSubscription(subscriptionRow)

  const { headers, body, method } = await buildPushPayload(
    { data: JSON.parse(JSON.stringify(payload)), options: { urgency: 'normal', ttl: 86400 } },
    subscription,
    vapid,
  )

  const response = await fetch(subscriptionRow.endpoint, {
    method,
    headers,
    body: body as unknown as BodyInit,
  })

  if (response.status === 410 || response.status === 404) {
    await db.delete(schema.pushSubscriptions)
      .where(eq(schema.pushSubscriptions.id, subscriptionRow.id))
    return 'expired'
  }

  if (!response.ok) {
    throw new Error(`Push failed: ${response.status} ${response.statusText}`)
  }
  return 'sent'
}

/**
 * Sendet eine Push-Notification an alle Geräte eines Users. Es genügt, wenn sie eines erreicht.
 * Wirft `NoPushDeviceError`, wenn kein Gerät verbunden ist oder alle abgelaufen sind. Scheitert
 * auch nur eines aus einem anderen Grund, gilt dessen Fehler: Es kann beim nächsten Versuch erreichbar sein.
 */
async function sendPushToUser(userId: number, payload: PushPayload, dbOverride?: NotifyDb): Promise<void> {
  const db = dbOverride ?? (await import('hub:db')).db

  const subscriptions = await db.select()
    .from(schema.pushSubscriptions)
    .where(eq(schema.pushSubscriptions.userId, userId))

  let reached = false
  const errors: unknown[] = []

  for (const sub of subscriptions) {
    try {
      if (await sendPush(db, sub, payload) === 'sent') reached = true
    }
    catch (e) {
      errors.push(e)
    }
  }

  if (reached) return
  throw errors[0] ?? new NoPushDeviceError(userId)
}

/**
 * Sendet eine Push-Notification an mehrere User (Batch).
 */
async function sendPushToUsers(userIds: number[], payload: PushPayload): Promise<void> {
  const { db } = await import('hub:db')

  const subscriptions = await db.select()
    .from(schema.pushSubscriptions)
    .where(inArray(schema.pushSubscriptions.userId, userIds))

  for (const sub of subscriptions) {
    try {
      await sendPush(db, sub, payload)
    }
    catch {
      // Fehler werden pro Delivery im Notification-Service geloggt
    }
  }
}

/**
 * Sendet eine Push-Notification an ALLE registrierten Subscriptions im System.
 * Gibt detaillierte Statistiken zurück. Nur für Admin-/Test-Zwecke gedacht.
 */
async function sendPushToAll(payload: PushPayload): Promise<PushBroadcastStats> {
  const { db } = await import('hub:db')

  const subscriptions = await db.select().from(schema.pushSubscriptions)
  const uniqueUsers = new Set(subscriptions.map(s => s.userId))

  let sent = 0
  let expired = 0
  let failed = 0

  for (const sub of subscriptions) {
    try {
      if (await sendPush(db, sub, payload) === 'sent') sent++
      else expired++
    }
    catch {
      failed++
    }
  }

  return {
    subscriptions: subscriptions.length,
    users: uniqueUsers.size,
    sent,
    expired,
    failed,
  }
}

export const pushService = {
  sendPush,
  sendPushToUser,
  sendPushToUsers,
  sendPushToAll,
}
