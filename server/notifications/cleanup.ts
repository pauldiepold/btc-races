import { and, eq, lt } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import type { NotifyDb } from './service'

const RETENTION_DAYS = 90

/**
 * Entfernt erledigte Notification-Jobs nach 90 Tagen, ihre Zustellungen gehen per
 * ON DELETE CASCADE mit. Fehlgeschlagene Jobs bleiben zur Fehlersuche.
 */
export async function cleanupNotifications(db: NotifyDb, now: Date = new Date()) {
  const cutoff = new Date(now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000)

  const deletedJobs = await db.delete(schema.notificationJobs)
    .where(and(eq(schema.notificationJobs.status, 'done'), lt(schema.notificationJobs.processedAt, cutoff)))
    .returning({ id: schema.notificationJobs.id })

  return { cutoff: cutoff.toISOString(), retentionDays: RETENTION_DAYS, deletedJobs: deletedJobs.length }
}
