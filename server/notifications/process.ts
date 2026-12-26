import { and, asc, desc, eq, exists, gte, inArray, isNotNull, isNull, lt, ne, notExists, notInArray, or, sql, type SQL } from 'drizzle-orm'
import { alias, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core'
import * as schema from '~~/server/db/schema'
import { chunk, IN_ARRAY_CHUNK_SIZE } from '~~/server/utils/chunk'
import { formatActorName } from '~~/shared/utils/member/format-actor-name'
import { emailReplacesLostPush } from '~~/shared/utils/notification/notification-channels'
import { SKIP_REASONS } from '~~/shared/utils/notification/notification-job-details'
import { RETIRED_NOTIFICATION_TYPES } from '~~/shared/utils/notification/notification-job-list'
import { withTimeout } from '~~/shared/utils/with-timeout'
import type { NotificationDeliveryStatus, NotificationType, StoredNotificationType } from '~~/shared/types/notifications'
import { buildDeliveryTasks } from './delivery-builder'
import { channelChoices, choiceTypes } from './preferences'
import { NoPushDeviceError } from './push'
import type { NotificationRecipient } from './recipients'
import { channelRules, type NotificationActor } from './registry'
import type { NotifyDb, OutgoingDelivery } from './service'

export type { OutgoingDelivery } from './service'

/** Versuche pro Zustellung bzw. für das Anlegen der Zustellungen eines Jobs. */
const MAX_ATTEMPTS = 3
/** Zustellungen pro Queue-Lauf, über alle Jobs hinweg. */
const DEFAULT_BATCH_SIZE = 50
/** Gleichzeitige Sendungen innerhalb eines Laufs (Workers: max. 6 offene Verbindungen). */
const DEFAULT_CONCURRENCY = 5
const SEND_TIMEOUT_MS = 15_000
/** Eine Zustellung, die so lange ohne Ergebnis „unterwegs“ ist, gilt als abgebrochen. */
const IN_FLIGHT_LEASE_MS = 5 * 60 * 1000
/** D1 erlaubt max. 100 gebundene Parameter pro Query. */
const INSERT_CHUNK_SIZE = 15 // 5 Parameter pro Zeile, mit Puffer

/**
 * Endgültig gescheitert: Die Queue versucht es nicht noch einmal. Das macht sie nur, solange
 * Versuche übrig sind und der Versand läuft (`claimDeliveries`). Im Altbestand sind auch
 * Versände abgeschlossen, deren Zustellungen noch Versuche übrig hätten.
 */
export const isFinalFailure = (jobStatus: AnySQLiteColumn) => and(
  eq(schema.notificationDeliveries.status, 'failed'),
  or(gte(schema.notificationDeliveries.attempts, MAX_ATTEMPTS), inArray(jobStatus, ['done', 'failed'])),
)

export interface ProcessQueueOptions {
  /** Transport einer einzelnen Zustellung. Wirft bei Fehlschlag, `NoPushDeviceError` ohne erreichbares Gerät. */
  sendDelivery: (delivery: OutgoingDelivery) => Promise<void>
  now?: () => Date
  batchSize?: number
  concurrency?: number
}

export interface ProcessQueueResult {
  /** Jobs, deren Zustellungen in diesem Lauf angelegt wurden. */
  prepared: number
  sent: number
  failed: number
  skipped: number
  /** Jobs, die in diesem Lauf abgeschlossen wurden (`done` oder `failed`). */
  completed: number
}

/**
 * Verarbeitet die Notification-Queue. Jeder Lauf hat ein festes Budget, damit auch
 * ein Massenversand (Ankündigung an alle) in kleinen Stücken über mehrere Läufe
 * geht, statt alles in einer Invocation zu verschicken (#281).
 *
 * Lebenszyklus eines Jobs:
 *   `pending`    → noch keine Zustellungen angelegt
 *   `processing` → Zustellungen angelegt, Versand läuft über einen oder mehrere Läufe
 *   `done`       → nichts mehr offen, mindestens eine Zustellung ging raus (oder es gab nichts zu tun)
 *   `failed`     → nichts mehr offen und keine Zustellung ging raus, oder das Anlegen scheiterte 3×
 *
 * Lebenszyklus einer Zustellung (pro Empfänger + Kanal):
 *   `pending` → `sent` | `failed` | `skipped` (inzwischen inaktives Mitglied, ADR-0003, kein Push-Gerät mehr
 *   oder entfallene Art).
 *   `failed` wird mit Backoff erneut versucht (max. 3 Versuche); `sent` nie.
 *   Fehlt das Push-Gerät, kommt bei Stufe „Persönlich“ eine Zustellung per E-Mail dazu (`skipLostPush`).
 *
 * Ablauf pro Lauf:
 *   0. Jobs entfallener Arten abschließen, ohne etwas zu verschicken
 *   1. Neue Jobs: Zustellungen anlegen (Präferenzen, Push-Abos, Aktiv-Status zu diesem Zeitpunkt)
 *   2. Hängengebliebene Zustellungen (Lauf abgebrochen) → `failed`, damit sie per Retry erneut gehen
 *   3. Bis zu `batchSize` offene Zustellungen beanspruchen — neueste Jobs zuerst,
 *      damit kleine Notifications nicht hinter einem Massenversand warten
 *   4. Aktiv-Status frisch prüfen, dann mit begrenzter Parallelität senden;
 *      jedes Ergebnis wird sofort geschrieben
 *   5. Jobs ohne offene Zustellungen abschließen
 */
export async function processQueue(db: NotifyDb, options: ProcessQueueOptions): Promise<ProcessQueueResult> {
  const now = options.now?.() ?? new Date()
  const batchSize = options.batchSize ?? DEFAULT_BATCH_SIZE
  const concurrency = options.concurrency ?? DEFAULT_CONCURRENCY

  const retired = await finishRetiredJobs(db, now)
  const { prepared, withoutDeliveries } = await prepareNewJobs(db, now)
  await failStuckDeliveries(db, now)
  const claimed = await claimDeliveries(db, now, batchSize)
  const counts = await sendClaimedDeliveries(db, claimed, options.sendDelivery, concurrency)
  const completed = retired.completed + withoutDeliveries + await completeFinishedJobs(db, now)

  return { prepared, ...counts, skipped: retired.skipped + counts.skipped, completed }
}

/**
 * Admin-Retry eines Jobs. Zurückgesetzt werden nur endgültig gescheiterte Zustellungen: Gesendetes
 * geht nie erneut raus, und was die Queue noch selbst versucht, behält Versuche und Wartezeit.
 * Scheiterte schon das Anlegen, beginnt der Job von vorn, auch wenn ein Teil der Zustellungen
 * schon angelegt war. Sonst ginge er nur an diesen Teil.
 * Läuft der Job noch und ist nichts endgültig gescheitert, ändert sich nichts.
 *
 * @returns `false`, wenn der Job nicht existiert.
 */
export async function retryJob(db: NotifyDb, jobId: number): Promise<boolean> {
  const jobs = schema.notificationJobs
  const deliveries = schema.notificationDeliveries

  const ofJob = (condition: SQL | undefined) => db.select({ id: deliveries.id })
    .from(deliveries)
    .innerJoin(jobs, eq(jobs.id, deliveries.jobId))
    .where(and(eq(deliveries.jobId, jobId), condition))

  // In einer Transaktion: Zurückgesetzte Zustellungen eines abgeschlossenen Jobs nähme die Queue nie wieder auf.
  const [found] = await db.batch([
    db.select({ id: jobs.id }).from(jobs).where(eq(jobs.id, jobId)),
    // Von vorn nur, wenn noch keine Zustellung versucht wurde: Das Anlegen verwirft alle vorhandenen.
    db.update(jobs)
      .set({ status: 'pending', attempts: 0, error: null, processedAt: null })
      .where(and(
        eq(jobs.id, jobId),
        eq(jobs.status, 'failed'),
        notExists(ofJob(or(ne(deliveries.status, 'pending'), isNotNull(deliveries.lastAttemptAt)))),
      )),
    db.update(deliveries)
      .set({ status: 'pending', attempts: 0, error: null, lastAttemptAt: null })
      .where(inArray(deliveries.id, ofJob(isFinalFailure(jobs.status)))),
    db.update(jobs)
      .set({ status: 'processing', error: null })
      .where(and(
        eq(jobs.id, jobId),
        inArray(jobs.status, ['done', 'failed']),
        exists(ofJob(eq(deliveries.status, 'pending'))),
      )),
  ])
  return found.length > 0
}

// ---------------------------------------------------------------------------
// 0. Entfallene Arten
// ---------------------------------------------------------------------------

/**
 * Schließt laufende Jobs entfallener Arten ab, gleich in welchem Zustand. Was nicht rausging, gilt als
 * übersprungen, auch wenn es vorher scheiterte. Vorlage und Texte gibt es nicht mehr.
 *
 * Startet jemand so einen Job mitten im Lauf erneut, ist der nächste Lauf dran: Die übrigen
 * Schritte nehmen nur `isActiveType`.
 */
async function finishRetiredJobs(db: NotifyDb, now: Date): Promise<{ skipped: number, completed: number }> {
  const jobs = schema.notificationJobs
  const deliveries = schema.notificationDeliveries
  const isRunningRetired = and(inArray(jobs.status, ['pending', 'processing']), inArray(jobs.type, RETIRED_NOTIFICATION_TYPES))

  const [skipped, completed] = await db.batch([
    db.update(deliveries)
      .set({ status: 'skipped', error: SKIP_REASONS.retiredType })
      .where(and(
        inArray(deliveries.status, ['pending', 'failed']),
        inArray(deliveries.jobId, db.select({ id: jobs.id }).from(jobs).where(isRunningRetired)),
      ))
      .returning({ id: deliveries.id }),
    db.update(jobs)
      .set({ status: 'done', error: null, processedAt: now })
      .where(isRunningRetired)
      .returning({ id: jobs.id }),
  ])
  return { skipped: skipped.length, completed: completed.length }
}

const isActiveType = notInArray(schema.notificationJobs.type, RETIRED_NOTIFICATION_TYPES)

// ---------------------------------------------------------------------------
// 1. Zustellungen anlegen
// ---------------------------------------------------------------------------

interface StoredJob {
  type: NotificationType
  payload: Record<string, unknown>
  recipients: NotificationRecipient[]
}

function parseStoredPayload(job: { type: StoredNotificationType, payload: string }): StoredJob {
  const stored = JSON.parse(job.payload) as Record<string, unknown>
  const { _recipients, ...payload } = stored
  return {
    // Beide Aufrufer lesen nur Jobs mit `isActiveType`.
    type: job.type as NotificationType,
    payload,
    recipients: (_recipients ?? []) as NotificationRecipient[],
  }
}

/** `withoutDeliveries`: Jobs, bei denen es nichts zu verschicken gab. Sie sind damit schon `done`. */
async function prepareNewJobs(db: NotifyDb, now: Date): Promise<{ prepared: number, withoutDeliveries: number }> {
  // Lauf starb während des letzten Anlegeversuchs → aufgeben statt ewig `pending`.
  await db.update(schema.notificationJobs)
    .set({ status: 'failed', error: 'preparation aborted' })
    .where(and(
      eq(schema.notificationJobs.status, 'pending'),
      gte(schema.notificationJobs.attempts, MAX_ATTEMPTS),
      lt(schema.notificationJobs.processedAt, new Date(now.getTime() - IN_FLIGHT_LEASE_MS)),
    ))

  const candidates = await db.select()
    .from(schema.notificationJobs)
    .where(and(
      eq(schema.notificationJobs.status, 'pending'),
      lt(schema.notificationJobs.attempts, MAX_ATTEMPTS),
      isActiveType,
    ))
    .orderBy(asc(schema.notificationJobs.id))

  // Backoff nach gescheitertem Anlegen: 2, 4 Minuten
  const eligible = candidates.filter((job) => {
    if (!job.processedAt) return true
    const backoffMs = Math.pow(2, job.attempts) * 60 * 1000
    return now.getTime() - job.processedAt.getTime() >= backoffMs
  })

  let prepared = 0
  let withoutDeliveries = 0
  for (const job of eligible) {
    // Optimistisch beanspruchen: ein parallel laufender Lauf bekommt den Job nicht.
    const claimed = await db.update(schema.notificationJobs)
      .set({ attempts: job.attempts + 1, processedAt: now })
      .where(and(
        eq(schema.notificationJobs.id, job.id),
        eq(schema.notificationJobs.status, 'pending'),
        eq(schema.notificationJobs.attempts, job.attempts),
      ))
      .returning({ id: schema.notificationJobs.id })
    if (claimed.length === 0) continue

    try {
      const taskCount = await createDeliveries(db, job.id, parseStoredPayload(job))
      await db.update(schema.notificationJobs)
        .set({ status: taskCount === 0 ? 'done' : 'processing', error: null, processedAt: now })
        .where(eq(schema.notificationJobs.id, job.id))
      prepared++
      if (taskCount === 0) withoutDeliveries++
    }
    catch (e) {
      const giveUp = job.attempts + 1 >= MAX_ATTEMPTS
      await db.update(schema.notificationJobs)
        .set({
          status: giveUp ? 'failed' : 'pending',
          error: e instanceof Error ? e.message : String(e),
          processedAt: now,
        })
        .where(eq(schema.notificationJobs.id, job.id))
    }
  }
  return { prepared, withoutDeliveries }
}

/** Inaktive Mitglieder erhalten keinerlei Notifications (ADR-0003). Max. ~90 IDs pro Aufruf (D1). */
async function selectActiveUserIds(db: NotifyDb, userIds: number[]): Promise<number[]> {
  const rows = await db.select({ userId: schema.users.id })
    .from(schema.users)
    .where(and(inArray(schema.users.id, userIds), eq(schema.users.membershipStatus, 'active')))
  return rows.map(r => r.userId)
}

async function createDeliveries(db: NotifyDb, jobId: number, job: StoredJob): Promise<number> {
  // Reste eines abgebrochenen Anlege-Versuchs verwerfen — gesendet wurde davon noch nichts.
  await db.delete(schema.notificationDeliveries)
    .where(eq(schema.notificationDeliveries.jobId, jobId))

  const userIds = job.recipients.map(r => r.userId)
  if (userIds.length === 0) return 0

  const preferences: Array<typeof schema.notificationPreferences.$inferSelect> = []
  const subscribedUserIds = new Set<number>()
  const activeUserIds = new Set<number>()

  for (const ids of chunk(userIds, IN_ARRAY_CHUNK_SIZE)) {
    const [prefRows, subRows, activeRows] = await Promise.all([
      db.select()
        .from(schema.notificationPreferences)
        .where(and(
          inArray(schema.notificationPreferences.userId, ids),
          inArray(schema.notificationPreferences.notificationType, choiceTypes(job.type)),
        )),
      db.select({ userId: schema.pushSubscriptions.userId })
        .from(schema.pushSubscriptions)
        .where(inArray(schema.pushSubscriptions.userId, ids)),
      selectActiveUserIds(db, ids),
    ])
    preferences.push(...prefRows)
    for (const r of subRows) subscribedUserIds.add(r.userId)
    for (const id of activeRows) activeUserIds.add(id)
  }

  const prefsByUser = new Map<number, typeof preferences>()
  for (const pref of preferences) {
    const existing = prefsByUser.get(pref.userId) ?? []
    existing.push(pref)
    prefsByUser.set(pref.userId, existing)
  }

  const tasks = buildDeliveryTasks(job.type, job.recipients, prefsByUser, subscribedUserIds, activeUserIds)

  for (const part of chunk(tasks, INSERT_CHUNK_SIZE)) {
    await db.insert(schema.notificationDeliveries).values(part.map(task => ({
      jobId,
      channel: task.channel,
      recipientId: task.recipient.userId,
      status: 'pending' as const,
    })))
  }
  return tasks.length
}

// ---------------------------------------------------------------------------
// 2. + 3. Offene Zustellungen beanspruchen
// ---------------------------------------------------------------------------

async function failStuckDeliveries(db: NotifyDb, now: Date): Promise<void> {
  await db.update(schema.notificationDeliveries)
    .set({ status: 'failed', error: 'timeout: delivery stuck in flight' })
    .where(and(
      eq(schema.notificationDeliveries.status, 'pending'),
      lt(schema.notificationDeliveries.lastAttemptAt, new Date(now.getTime() - IN_FLIGHT_LEASE_MS)),
    ))
}

type ClaimedDelivery = typeof schema.notificationDeliveries.$inferSelect

/**
 * Beansprucht bis zu `limit` offene Zustellungen in einem einzigen UPDATE, damit
 * sich überlappende Läufe nie dieselbe Zustellung greifen. „Unterwegs“ heißt:
 * `pending` mit gesetztem `lastAttemptAt`.
 */
async function claimDeliveries(db: NotifyDb, now: Date, limit: number): Promise<ClaimedDelivery[]> {
  const d = schema.notificationDeliveries
  const nowSeconds = Math.floor(now.getTime() / 1000)

  const openIds = db.select({ id: d.id })
    .from(d)
    .innerJoin(schema.notificationJobs, eq(schema.notificationJobs.id, d.jobId))
    .where(and(
      eq(schema.notificationJobs.status, 'processing'),
      isActiveType,
      or(
        and(eq(d.status, 'pending'), isNull(d.lastAttemptAt)),
        // Retry mit Backoff: 2, 4 Minuten nach dem letzten Versuch
        and(
          eq(d.status, 'failed'),
          lt(d.attempts, MAX_ATTEMPTS),
          // coalesce: Zustellungen aus der Zeit vor #281 haben kein lastAttemptAt
          sql`coalesce(${d.lastAttemptAt}, 0) + (1 << ${d.attempts}) * 60 <= ${nowSeconds}`,
        ),
      ),
    ))
    .orderBy(desc(d.jobId), asc(d.id))
    .limit(limit)

  return db.update(d)
    .set({ status: 'pending', attempts: sql`${d.attempts} + 1`, lastAttemptAt: now })
    .where(inArray(d.id, openIds))
    .returning()
}

// ---------------------------------------------------------------------------
// 4. Senden
// ---------------------------------------------------------------------------

async function resolveActor(db: NotifyDb, actorUserId: number | null): Promise<NotificationActor | undefined> {
  if (actorUserId == null) return undefined
  const row = await db.query.users.findFirst({
    where: eq(schema.users.id, actorUserId),
    columns: { id: true, firstName: true, lastName: true },
  })
  if (!row) return undefined
  const firstName = row.firstName ?? ''
  return { userId: row.id, firstName, name: formatActorName(firstName, row.lastName ?? '') }
}

async function runWithConcurrency<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++]!
      await fn(item)
    }
  })
  await Promise.all(workers)
}

async function sendClaimedDeliveries(
  db: NotifyDb,
  claimed: ClaimedDelivery[],
  send: ProcessQueueOptions['sendDelivery'],
  concurrency: number,
): Promise<{ sent: number, failed: number, skipped: number }> {
  const counts = { sent: 0, failed: 0, skipped: 0 }
  if (claimed.length === 0) return counts

  const jobIds = [...new Set(claimed.map(c => c.jobId))]
  const jobRows = await db.select().from(schema.notificationJobs)
    .where(inArray(schema.notificationJobs.id, jobIds))

  const jobContexts = new Map<number, StoredJob & { actor: NotificationActor | undefined }>()
  for (const job of jobRows) {
    jobContexts.set(job.id, { ...parseStoredPayload(job), actor: await resolveActor(db, job.actorUserId ?? null) })
  }

  // ADR-0003: Aktiv-Status unmittelbar vor dem Versand frisch prüfen — ein
  // Massenversand kann sich über viele Läufe erstrecken.
  const activeUserIds = new Set(await selectActiveUserIds(db, [...new Set(claimed.map(c => c.recipientId))]))

  async function record(id: number, status: Exclude<NotificationDeliveryStatus, 'pending'>, error: string | null) {
    await db.update(schema.notificationDeliveries)
      .set({ status, error, sentAt: status === 'sent' ? new Date() : null })
      .where(eq(schema.notificationDeliveries.id, id))
    counts[status]++
  }

  await runWithConcurrency(claimed, concurrency, async (delivery) => {
    if (!activeUserIds.has(delivery.recipientId)) {
      await record(delivery.id, 'skipped', SKIP_REASONS.inactive)
      return
    }
    const job = jobContexts.get(delivery.jobId)
    const recipient = job?.recipients.find(r => r.userId === delivery.recipientId)
    if (!job || !recipient) {
      await record(delivery.id, 'failed', 'recipient not found in job payload')
      return
    }
    try {
      await withTimeout(
        send({ type: job.type, channel: delivery.channel, recipient, payload: job.payload, actor: job.actor }),
        SEND_TIMEOUT_MS,
        `${delivery.channel} send`,
      )
      await record(delivery.id, 'sent', null)
    }
    catch (e) {
      if (e instanceof NoPushDeviceError) {
        if (await skipLostPush(db, delivery, job.type)) counts.skipped++
        return
      }
      await record(delivery.id, 'failed', e instanceof Error ? e.message : String(e))
    }
  })

  return counts
}

/**
 * Überspringt eine Push-Zustellung ohne erreichbares Gerät und legt, wenn die Kanalregel es
 * vorsieht, im selben Versand die E-Mail als Ersatz an. Sie geht im nächsten Lauf raus.
 *
 * Beides in einer Transaktion: Bräche es dazwischen ab, ginge die E-Mail verloren, oder der Versand
 * gälte ohne sie als abgeschlossen. Beide Schritte greifen nur, solange dieser Lauf die Zustellung
 * noch beansprucht. Hat inzwischen ein anderer sie übernommen, entscheidet der.
 *
 * @returns `false`, wenn ein anderer Lauf sie übernommen hat.
 */
async function skipLostPush(db: NotifyDb, delivery: ClaimedDelivery, type: NotificationType): Promise<boolean> {
  const d = schema.notificationDeliveries
  const prefs = schema.notificationPreferences
  const existing = alias(d, 'existing')

  const stillClaimed = and(eq(d.id, delivery.id), eq(d.status, 'pending'), eq(d.attempts, delivery.attempts))
  const skip = db.update(d)
    .set({ status: 'skipped', error: SKIP_REASONS.noPushDevice })
    .where(stillClaimed)
    .returning({ id: d.id })

  // Frisch gelesen: Das Mitglied kann seine Wahl seit dem Anlegen geändert haben.
  const rows = await db.select().from(prefs)
    .where(and(eq(prefs.userId, delivery.recipientId), inArray(prefs.notificationType, choiceTypes(type))))
  if (!emailReplacesLostPush(channelRules(type), channelChoices(type, rows))) {
    return (await skip).length > 0
  }

  const [, skipped] = await db.batch([
    // Höchstens eine E-Mail je Person und Versand, auch wenn es sie durch eigene Wahl schon gibt.
    db.insert(d).select(
      db.select({
        id: sql`null`.as('id'),
        jobId: d.jobId,
        channel: sql`'email'`.as('channel'),
        recipientId: d.recipientId,
        status: sql`'pending'`.as('status'),
        error: sql`null`.as('error'),
        attempts: sql`0`.as('attempts'),
        lastAttemptAt: sql`null`.as('last_attempt_at'),
        sentAt: sql`null`.as('sent_at'),
      })
        .from(d)
        .where(and(
          stillClaimed,
          notExists(db.select({ id: existing.id }).from(existing).where(and(
            eq(existing.jobId, delivery.jobId),
            eq(existing.recipientId, delivery.recipientId),
            eq(existing.channel, 'email'),
          ))),
        )),
    ),
    skip,
  ])
  return skipped.length > 0
}

// ---------------------------------------------------------------------------
// 5. Jobs abschließen
// ---------------------------------------------------------------------------

async function completeFinishedJobs(db: NotifyDb, now: Date): Promise<number> {
  const d = schema.notificationDeliveries
  const isOpen = or(eq(d.status, 'pending'), and(eq(d.status, 'failed'), lt(d.attempts, MAX_ATTEMPTS)))
  const rows = await db.select({
    jobId: schema.notificationJobs.id,
    total: sql<number>`count(${d.id})`,
    open: sql<number>`coalesce(sum(case when ${isOpen} then 1 else 0 end), 0)`,
    sent: sql<number>`coalesce(sum(case when ${d.status} = 'sent' then 1 else 0 end), 0)`,
    failed: sql<number>`coalesce(sum(case when ${d.status} = 'failed' then 1 else 0 end), 0)`,
  })
    .from(schema.notificationJobs)
    .leftJoin(d, eq(d.jobId, schema.notificationJobs.id))
    .where(eq(schema.notificationJobs.status, 'processing'))
    .groupBy(schema.notificationJobs.id)

  let completed = 0
  for (const row of rows) {
    if (Number(row.total) === 0) {
      // Nur Altbestand aus der Zeit vor #281 (Lauf brach vor dem Schreiben der
      // Zustellungen ab): neu vorbereiten. Neue Jobs gehen nie ohne Zustellungen
      // in `processing`.
      await db.update(schema.notificationJobs)
        .set({ status: 'pending', attempts: 0, processedAt: null })
        .where(eq(schema.notificationJobs.id, row.jobId))
      continue
    }
    if (Number(row.open) > 0) continue
    const allFailed = Number(row.sent) === 0 && Number(row.failed) > 0
    // Seit dem Lesen kann `retryJob` Zustellungen zurückgesetzt haben. In einem abgeschlossenen
    // Job nähme die Queue sie nie wieder auf.
    const closed = await db.update(schema.notificationJobs)
      .set({
        status: allFailed ? 'failed' : 'done',
        error: allFailed ? 'all deliveries failed' : null,
        processedAt: now,
      })
      .where(and(
        eq(schema.notificationJobs.id, row.jobId),
        eq(schema.notificationJobs.status, 'processing'),
        notExists(db.select({ id: d.id }).from(d).where(and(eq(d.jobId, row.jobId), isOpen))),
      ))
      .returning({ id: schema.notificationJobs.id })
    completed += closed.length
  }
  return completed
}
