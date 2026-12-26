import type { ThreadRow, AppDb } from './persistence'

/**
 * Stellt einen `thread_announcement`-Job an alle Mitglieder in die Queue. Den Autor nimmt `notify`
 * heraus, inaktive erst der Worker (ADR-0003). Stummschalten wirkt hier nicht, und die E-Mail ist
 * Pflicht (Stufe „Wichtig“); abschalten lässt sich nur Push.
 *
 * Fehler werden geloggt, blockieren die Operation aber nicht (analog
 * `dispatchNewCommentNotification`).
 */
export async function dispatchAnnouncementNotification(
  thread: ThreadRow,
  actorUserId: number,
  db: AppDb,
): Promise<void> {
  try {
    const siteUrl = useRuntimeConfig().public.siteUrl
    const threadLink = `${siteUrl}/beitraege/${thread.id}`

    const { renderMarkdown } = await import('~~/shared/utils/markdown')
    const { notify } = await import('~~/server/notifications/service')
    const { recipients } = await import('~~/server/notifications/recipients')

    await notify({
      type: 'thread_announcement',
      recipients: await recipients.allMembers(db),
      actorUserId,
      payload: {
        threadTitle: thread.title ?? 'Ankündigung',
        bodyMarkdown: thread.body ?? '',
        bodyHtml: renderMarkdown(thread.body ?? ''),
        threadLink,
      },
    }, db)
  }
  catch (err) {
    console.error('[Notification] thread_announcement:', err)
  }
}
