import { and, eq, notExists, sql } from 'drizzle-orm'
import type { z } from 'zod'
import * as schema from '~~/server/db/schema'
import { emailService } from '~~/server/email/service'
import type { NotificationChannel, NotificationType } from '~~/shared/types/notifications'
import { actorNames, getNotificationDefinition } from './registry'
import type { AnyNotificationDefinition, NotificationActor, notificationRegistry } from './registry'
import { pushService } from './push'
import type { NotificationRecipient } from './recipients'

export type { NotificationRecipient } from './recipients'

/**
 * DB-Handle: per Default das Hub-Binding, in Tests übergibt der Caller die libsql-In-Memory-DB.
 */
export type NotifyDb = typeof import('hub:db')['db']

async function getDefaultDb(): Promise<NotifyDb> {
  const mod = await import('hub:db')
  return mod.db
}

type PayloadOf<T extends NotificationType>
  = (typeof notificationRegistry)[T]['payload'] extends z.ZodType<infer P> ? P : never

type ActorRequirementOf<T extends NotificationType> = (typeof notificationRegistry)[T]['actor']

/**
 * Argumentform für `notify()`. `actorUserId` ist required, wenn der Notification-Typ
 * `actor: 'required'` deklariert; sonst optional bzw. nicht erlaubt.
 */
export type NotifyOptions<T extends NotificationType> = {
  type: T
  recipients: NotificationRecipient[]
  payload: PayloadOf<T>
  eventId?: number
  /**
   * Höchstens ein Versand dieser Art je Schlüssel, etwa dem Kalendertag. Gilt auch, wenn der erste
   * gescheitert ist: Er lässt sich erneut senden, und dann kämen zwei.
   */
  onceKey?: string
} & (ActorRequirementOf<T> extends 'required'
  ? { actorUserId: number }
  : { actorUserId?: number })

interface NotifyResult {
  /** `null`, wenn es niemanden zu benachrichtigen gibt oder den Versand zum `onceKey` schon. */
  jobId: number | null
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Validiert Payload gegen Registry-Schema und legt einen Notification-Job in die Queue.
 * Wirft bei Schema-Verletzung — Aufrufer (API-Route) sollte try/catch verwenden.
 *
 * Immer mit `await` aufrufen: Cloudflare Workers beenden mit der Antwort auch offene Promises, der
 * Job ginge sonst verloren. Zugestellt wird später aus der Queue, gewartet wird nur auf das INSERT.
 *
 * Niemand wird über die eigene Aktion benachrichtigt: Wer sie auslöst, fällt hier heraus, für alle
 * Arten. Aufrufer filtern nicht selbst. Bleibt niemand übrig, entsteht kein Job.
 */
export async function notify<T extends NotificationType>(
  options: NotifyOptions<T>,
  dbOverride?: NotifyDb,
): Promise<NotifyResult> {
  const db = dbOverride ?? await getDefaultDb()
  const { type, payload, eventId, onceKey } = options
  const actorUserId = (options as { actorUserId?: number }).actorUserId

  const definition = getNotificationDefinition(type)

  // C1: Payload-Validierung beim Enqueue. Programmierfehler → API-Route bekommt Error.
  definition.payload.parse(payload)

  if (definition.actor === 'required' && actorUserId == null) {
    throw new Error(`notify(${type}): actorUserId is required`)
  }

  // Ohne Aktor (Erinnerung, LADV-Sync) hat es niemand selbst getan, dann bleiben alle.
  const recipients = options.recipients.filter(({ userId }) => userId !== actorUserId)
  if (recipients.length === 0) return { jobId: null }

  const storedPayload = JSON.stringify({ ...(payload as object), eventId, _onceKey: onceKey, _recipients: recipients })

  if (onceKey !== undefined) return { jobId: await insertJobOnce(db, type, storedPayload, actorUserId ?? null, onceKey) }

  const rows = await db.insert(schema.notificationJobs).values({
    type,
    status: 'pending',
    payload: storedPayload,
    actorUserId: actorUserId ?? null,
    attempts: 0,
  }).returning({ id: schema.notificationJobs.id })

  return { jobId: rows[0]!.id }
}

/** Prüfen und Anlegen in einer Anweisung: Zwei gleichzeitige Läufe legen so nur einen Job an. */
async function insertJobOnce(db: NotifyDb, type: NotificationType, payload: string, actorUserId: number | null, onceKey: string): Promise<number | null> {
  const jobs = schema.notificationJobs
  const existing = db.select({ id: jobs.id })
    .from(jobs)
    .where(and(eq(jobs.type, type), sql`json_extract(${jobs.payload}, '$._onceKey') = ${onceKey}`))

  const rows = await db.insert(jobs).select(
    db.select({
      id: sql`null`.as('id'),
      type: sql`${type}`.as('type'),
      status: sql`'pending'`.as('status'),
      payload: sql`${payload}`.as('payload'),
      actorUserId: sql`${actorUserId}`.as('actor_user_id'),
      attempts: sql`0`.as('attempts'),
      error: sql`null`.as('error'),
      createdAt: sql`unixepoch()`.as('created_at'),
      processedAt: sql`null`.as('processed_at'),
    })
      .from(sql`(select 1)`)
      .where(notExists(existing)),
  ).returning({ id: jobs.id })
  return rows[0]?.id ?? null
}

// ---------------------------------------------------------------------------
// Transport einer einzelnen Zustellung — wird ausschließlich aus processQueue()
// aufgerufen. Wirft bei Fehlschlag.
// ---------------------------------------------------------------------------

/**
 * Eine zum Versand anstehende Zustellung: ein Empfänger, ein Kanal.
 */
export interface OutgoingDelivery {
  type: NotificationType
  channel: NotificationChannel
  recipient: NotificationRecipient
  /** Wie im Auftrag gespeichert, also womöglich in einer älteren Form. Erst das Schema der Art ergänzt sie. */
  payload: Record<string, unknown>
  /** Fehlt auch bei `actor: 'required'`, wenn es die Person nicht mehr gibt. */
  actor: NotificationActor | undefined
}

async function sendEmailDelivery({ type, recipient, payload: stored, actor: triggeredBy }: OutgoingDelivery): Promise<void> {
  if (!recipient.email) throw new Error('No email address')

  const definition: AnyNotificationDefinition = getNotificationDefinition(type)
  const { email } = definition
  if (!email) throw new Error(`${type} has no email`)
  const payload = definition.payload.parse(stored)
  const actor = actorNames(definition, triggeredBy)
  const subject = email.subject(payload, { recipient, actor })
  const props = email.props(payload, { recipient, actor })

  const { html } = await renderEmailComponent(email.component, props, { pretty: true })
  const { text = '' } = await renderEmailComponent(email.component, props, { plainText: true })

  await emailService.sendEmail({
    to: [{ address: recipient.email, displayName: recipient.firstName }],
    subject,
    html,
    text,
  })
}

async function sendPushDelivery({ type, recipient, payload, actor }: OutgoingDelivery, db?: NotifyDb): Promise<void> {
  const definition: AnyNotificationDefinition = getNotificationDefinition(type)
  if (!definition.push) throw new Error(`${type} has no push`)
  await pushService.sendPushToUser(recipient.userId, definition.push(definition.payload.parse(payload), { actor: actorNames(definition, actor) }), db)
}

/**
 * Produktiver Transport: E-Mail über den Email-Service, Push an alle Geräte des Empfängers.
 */
export function sendDelivery(delivery: OutgoingDelivery, dbOverride?: NotifyDb): Promise<void> {
  return delivery.channel === 'email' ? sendEmailDelivery(delivery) : sendPushDelivery(delivery, dbOverride)
}

export const notificationService = {
  notify,
}
