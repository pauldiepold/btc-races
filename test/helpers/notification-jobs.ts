import type { TestDb } from './test-db'
import type { NotificationChannel, NotificationDeliveryStatus, StoredNotificationType } from '~~/shared/types/notifications'

export type NotificationJobRow = {
  id: number
  type: StoredNotificationType
  actorUserId: number | null
  payload: Record<string, unknown> & { _recipients: Array<{ userId: number }> }
}

/**
 * Liest persistierte Notification-Jobs aus der Test-DB und parst das JSON-Payload.
 * Test-Asserts nutzen das statt einer Recorder-Doppelimplementierung.
 */
export async function loadNotificationJobs(testDb: TestDb): Promise<NotificationJobRow[]> {
  const rows = await testDb.db.select().from(testDb.schema.notificationJobs)
  return rows.map(row => ({
    id: row.id,
    type: row.type,
    actorUserId: row.actorUserId,
    payload: JSON.parse(row.payload),
  }))
}

export type NotificationDeliveryRow = {
  jobId: number
  channel: NotificationChannel
  recipientId: number
  status: NotificationDeliveryStatus
  attempts: number
  error: string | null
}

/**
 * Liest die Zustellungen (Fortschritt pro Empfänger + Kanal) aus der Test-DB.
 */
export async function loadNotificationDeliveries(testDb: TestDb): Promise<NotificationDeliveryRow[]> {
  const rows = await testDb.db.select().from(testDb.schema.notificationDeliveries)
  return rows.map(row => ({
    jobId: row.jobId,
    channel: row.channel,
    recipientId: row.recipientId,
    status: row.status,
    attempts: row.attempts,
    error: row.error,
  }))
}

/**
 * Liest den Status eines Notification-Jobs aus der Test-DB.
 */
export async function loadJobStatus(testDb: TestDb, jobId: number): Promise<string | undefined> {
  const rows = await testDb.db.select().from(testDb.schema.notificationJobs)
  return rows.find(r => r.id === jobId)?.status
}
