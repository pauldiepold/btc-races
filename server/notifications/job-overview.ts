import { and, asc, count, countDistinct, desc, eq, exists, gte, inArray, ne, notExists, or, sql } from 'drizzle-orm'
import type { AnySQLiteColumn } from 'drizzle-orm/sqlite-core'
import * as schema from '~~/server/db/schema'
import type {
  NotificationChannel,
  NotificationJobDetails,
  NotificationJobListResponse,
  NotificationJobStateFilter,
  NotificationSummary,
  StoredNotificationType,
} from '~~/shared/types/notifications'
import { isFinalFailure } from './process'
import type { NotifyDb } from './service'

const jobs = schema.notificationJobs
const deliveries = schema.notificationDeliveries

const isWaiting = inArray(jobs.status, ['pending', 'processing'])

/**
 * Steht fest, wer den Versand bekommt? Bricht das Anlegen der Zustellungen ab, bleibt ein Teil
 * von ihnen liegen. Er zählt nicht, `processQueue` und `retryJob` beginnen von vorn.
 */
const isPrepared = (jobStatus: AnySQLiteColumn) => and(
  ne(jobStatus, 'pending'),
  or(ne(jobStatus, 'failed'), ne(deliveries.status, 'pending')),
)

/** Unterabfrage: die endgültig gescheiterten Zustellungen des Versands in der äußeren Abfrage. */
const finalFailures = (db: NotifyDb) => db.select({ id: deliveries.id })
  .from(deliveries)
  .where(and(eq(deliveries.jobId, jobs.id), isFinalFailure(jobs.status)))

export interface NotificationJobQuery {
  state: NotificationJobStateFilter | null
  type: StoredNotificationType | null
  /** So viele der neuesten. „Ältere laden“ fragt mit einem höheren Wert alles noch einmal ab, damit auch der Stand der oberen stimmt. */
  limit: number
}

/** Versände, neueste zuerst, mit der Zahl der Personen und Zustellungen. */
export async function listNotificationJobs(
  db: NotifyDb,
  { state, type, limit }: NotificationJobQuery,
): Promise<NotificationJobListResponse> {
  const matches = and(
    type ? eq(jobs.type, type) : undefined,
    state === 'waiting' ? isWaiting : undefined,
    state === 'failed' ? or(eq(jobs.status, 'failed'), exists(finalFailures(db))) : undefined,
  )

  // Erst die Seite, dann ihre Zustellungen: So zählt die Abfrage nicht die aller Versände.
  const page = db.select({
    id: jobs.id,
    type: jobs.type,
    status: jobs.status,
    createdAt: jobs.createdAt,
    subject: sql<string | null>`coalesce(json_extract(${jobs.payload}, '$.eventName'), json_extract(${jobs.payload}, '$.threadTitle'))`.as('subject'),
  })
    .from(jobs)
    .where(matches)
    .orderBy(desc(jobs.createdAt), desc(jobs.id))
    .limit(limit)
    .as('page')

  const rows = await db.select({
    id: page.id,
    type: page.type,
    status: page.status,
    createdAt: page.createdAt,
    subject: page.subject,
    recipientCount: countDistinct(deliveries.recipientId),
    deliveryCount: count(deliveries.id),
    failedCount: sql<number>`count(case when ${isFinalFailure(page.status)} then 1 end)`,
  })
    .from(page)
    .leftJoin(deliveries, and(eq(deliveries.jobId, page.id), isPrepared(page.status)))
    .groupBy(page.id)
    .orderBy(desc(page.createdAt), desc(page.id))

  const [all] = await db.select({ total: count() }).from(jobs).where(matches)

  return {
    items: rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString() })),
    total: all!.total,
  }
}

/** Einzelheiten zu einem Versand, `null`, wenn es ihn nicht gibt. */
export async function getNotificationJob(db: NotifyDb, id: number): Promise<NotificationJobDetails | null> {
  const [job] = await db.select().from(jobs).where(eq(jobs.id, id))
  if (!job) return null

  const rows = await db.select({
    channel: deliveries.channel,
    recipientId: deliveries.recipientId,
    status: deliveries.status,
    isFinalFailure: sql<number>`coalesce(${isFinalFailure(jobs.status)}, 0)`,
    error: deliveries.error,
    sentAt: deliveries.sentAt,
    firstName: schema.users.firstName,
    lastName: schema.users.lastName,
    email: schema.users.email,
  })
    .from(deliveries)
    .innerJoin(jobs, eq(deliveries.jobId, jobs.id))
    .innerJoin(schema.users, eq(deliveries.recipientId, schema.users.id))
    .where(and(eq(deliveries.jobId, id), isPrepared(jobs.status)))
    .orderBy(asc(deliveries.id))

  // Bei einer Nachricht an alle stehen in `_recipients` sehr viele Personen.
  const { _recipients, _onceKey, ...payload } = JSON.parse(job.payload) as Record<string, unknown>

  return {
    id: job.id,
    status: job.status,
    attempts: job.attempts,
    error: job.error,
    payload,
    deliveries: rows.map(({ firstName, lastName, email, status, isFinalFailure, sentAt, ...row }) => ({
      ...row,
      recipientName: [firstName, lastName].filter(Boolean).join(' ') || email,
      status: status === 'failed' && !isFinalFailure ? 'pending' : status,
      sentAt: sentAt?.toISOString() ?? null,
    })),
  }
}

const RECENT_DAYS = 7

/** Was wartet und was in den letzten 7 Tagen endgültig gescheitert ist. Es zählt, wann der Versand ausgelöst wurde, wie in der Liste. */
export async function getNotificationSummary(db: NotifyDb, now: Date): Promise<NotificationSummary> {
  const isRecent = gte(jobs.createdAt, new Date(now.getTime() - RECENT_DAYS * 86_400_000))

  const [waiting] = await db.select({ n: count() }).from(jobs).where(isWaiting)
  const [unsent] = await db.select({ n: count() }).from(jobs)
    .where(and(isRecent, eq(jobs.status, 'failed'), notExists(finalFailures(db))))
  const byChannel = await db.select({ channel: deliveries.channel, n: count() })
    .from(deliveries)
    .innerJoin(jobs, eq(deliveries.jobId, jobs.id))
    .where(and(isRecent, isFinalFailure(jobs.status)))
    .groupBy(deliveries.channel)

  const failed = (channel: NotificationChannel) => byChannel.find(row => row.channel === channel)?.n ?? 0
  return {
    waiting: waiting!.n,
    recentFailures: { email: failed('email'), push: failed('push'), unsent: unsent!.n },
  }
}
