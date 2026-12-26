import { eq, inArray } from 'drizzle-orm'
import * as schema from '~~/server/db/schema'
import { chunk, IN_ARRAY_CHUNK_SIZE } from '~~/server/utils/chunk'
import type { NotificationRecipient } from '~~/server/notifications/recipients'
import { eventCommentsPath, NEWEST_COMMENT_HASH, postPath } from '~~/shared/utils/threads/thread-reference'
import { roomTitle } from './rooms'
import { loadRecipientInputs, resolveRecipients } from './recipients'
import type { AppDb, CommentRow, ThreadRow } from './persistence'

/**
 * Stellt einen `thread_new_comment`-Job in die Queue, wenn es jenseits des
 * Trigger-Autors Empfänger gibt. Fehler werden geloggt, blockieren die
 * Operation aber nicht (analog `dispatchEventNotifications`).
 *
 * Bei einer Antwort bekommt die zitierte Person statt des allgemeinen einen eigenen Job mit
 * `isReply`. Sie steht dann in genau einem der beiden, also zählt auch jede Wiederholung nur einmal.
 *
 * @param quoted Bezugskommentar einer Antwort
 */
export async function dispatchNewCommentNotification(
  thread: ThreadRow,
  comment: CommentRow,
  quoted: CommentRow | undefined,
  actorUserId: number,
  db: AppDb,
): Promise<void> {
  try {
    const inputs = await loadRecipientInputs(db, {
      threadId: thread.id,
      eventId: thread.eventId,
      triggerAuthorId: actorUserId,
    })
    const recipientIds = resolveRecipients(inputs)
    if (recipientIds.length === 0) return

    const recipients: NotificationRecipient[] = []
    for (const ids of chunk(recipientIds, IN_ARRAY_CHUNK_SIZE)) {
      const userRows = await db
        .select({
          userId: schema.users.id,
          email: schema.users.email,
          firstName: schema.users.firstName,
        })
        .from(schema.users)
        .where(inArray(schema.users.id, ids))
      recipients.push(...userRows.map(r => ({ ...r, firstName: r.firstName ?? undefined })))
    }
    if (recipients.length === 0) return

    const threadTitle = await deriveThreadTitle(db, thread)
    const roomLabel = roomTitle(thread.roomSlug)
    const threadLink = await buildThreadLink(thread)

    const { renderMarkdown } = await import('~~/shared/utils/markdown')
    const { notify } = await import('~~/server/notifications/service')
    const payload = {
      threadTitle,
      roomLabel,
      commentBodyMarkdown: comment.body,
      commentBodyHtml: renderMarkdown(comment.body),
      threadLink,
    }
    const enqueue = async (recipients: NotificationRecipient[], extra: { isReply?: true } = {}) => {
      if (recipients.length === 0) return
      try {
        await notify({ type: 'thread_new_comment', recipients, actorUserId, payload: { ...payload, ...extra } }, db)
      }
      catch (err) {
        // Einzeln abgefangen: Scheitert der eine Job, geht der andere trotzdem raus.
        console.error('[Notification] thread_new_comment:', err)
      }
    }

    // Ist das Original schon gelöscht, gilt für alle der allgemeine Text.
    const quotedUserId = quoted?.deletedAt === null ? quoted.userId : null
    await enqueue(recipients.filter(r => r.userId !== quotedUserId))
    await enqueue(recipients.filter(r => r.userId === quotedUserId), { isReply: true })
  }
  catch (err) {
    console.error('[Notification] thread_new_comment:', err)
  }
}

async function deriveThreadTitle(db: AppDb, thread: ThreadRow): Promise<string> {
  if (thread.title) return thread.title
  if (thread.eventId != null) {
    const event = await db.query.events.findFirst({
      where: eq(schema.events.id, thread.eventId),
      columns: { name: true },
    })
    if (event?.name) return event.name
  }
  return thread.eventId != null ? 'Event' : 'Beitrag'
}

async function buildThreadLink(thread: ThreadRow): Promise<string> {
  const siteUrl = useRuntimeConfig().public.siteUrl
  if (thread.eventId != null) {
    const { encodeEventId } = await import('~~/server/utils/sqids')
    return `${siteUrl}${eventCommentsPath(encodeEventId(thread.eventId))}`
  }
  return `${siteUrl}${postPath(thread.id)}${NEWEST_COMMENT_HASH}`
}
