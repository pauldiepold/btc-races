import { THREAD_BODY_MAX_LENGTH, THREAD_TITLE_MAX_LENGTH } from '~~/shared/utils/threads/thread-form'
import type { ThreadActor } from './actor'
import { ThreadError } from './errors'
import { findThreadById, updateThreadContent, type AppDb } from './persistence'
import { canEditThread } from '~~/shared/utils/threads/thread-rules'

export type EditThreadInput = {
  threadId: number
  title: string
  body: string
}

export type EditThreadDeps = {
  db: AppDb
}

/**
 * Editiert Titel und Body eines Beitrags, Rechte siehe `canEditThread`. Hebt
 * `lastActivityAt` NICHT. Ohne echte Änderung gilt der Beitrag nicht als bearbeitet.
 */
export async function editThread(
  input: EditThreadInput,
  actor: ThreadActor,
  deps: EditThreadDeps,
): Promise<void> {
  const thread = await findThreadById(deps.db, input.threadId)
  if (!thread) throw new ThreadError('thread_not_found')

  if (!canEditThread(actor, thread)) {
    throw new ThreadError('forbidden')
  }

  if (
    input.title.trim().length > THREAD_TITLE_MAX_LENGTH
    || input.body.trim().length > THREAD_BODY_MAX_LENGTH
  ) {
    throw new ThreadError('thread_too_long')
  }

  if (input.title === thread.title && input.body === thread.body) return

  await updateThreadContent(deps.db, input.threadId, {
    title: input.title,
    body: input.body,
  })
}
