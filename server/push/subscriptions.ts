import { and, eq, ne } from 'drizzle-orm'
import type { db as hubDb } from 'hub:db'
import * as schema from '~~/server/db/schema'

export type AppDb = typeof hubDb

export type Device = {
  /** Die Adresse beim Push-Dienst. Sie unterscheidet die Geräte. */
  endpoint: string
  keys: { auth: string, p256dh: string }
  deviceHint: 'iOS' | 'Android' | 'Desktop'
}

/**
 * Verbindet ein Gerät mit dem Mitglied, neu oder mit neuen Schlüsseln. Ein Gerät gehört
 * höchstens einem Mitglied: Einträge anderer für dasselbe Gerät entfallen.
 */
export async function connectDevice(db: AppDb, userId: number, device: Device): Promise<void> {
  const values = {
    keysAuth: device.keys.auth,
    keysP256dh: device.keys.p256dh,
    deviceHint: device.deviceHint,
  }

  // Zuerst lösen: Bricht es danach ab, bekommt das Gerät lieber nichts als Fremdes.
  await db.delete(schema.pushSubscriptions)
    .where(and(
      eq(schema.pushSubscriptions.endpoint, device.endpoint),
      ne(schema.pushSubscriptions.userId, userId),
    ))

  await db.insert(schema.pushSubscriptions)
    .values({ userId, endpoint: device.endpoint, ...values })
    .onConflictDoUpdate({
      target: [schema.pushSubscriptions.userId, schema.pushSubscriptions.endpoint],
      set: values,
    })
}

/** Meldet das Gerät für dieses Mitglied ab. Einträge anderer Mitglieder bleiben. */
export async function disconnectDevice(db: AppDb, userId: number, endpoint: string): Promise<void> {
  await db.delete(schema.pushSubscriptions)
    .where(and(
      eq(schema.pushSubscriptions.userId, userId),
      eq(schema.pushSubscriptions.endpoint, endpoint),
    ))
}
