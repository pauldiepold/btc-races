import type { ThreadWithAuthor } from '~~/shared/types/threads'
import { threadAuthor } from './author'
import { ThreadError } from './errors'
import { findThreadWithAuthor, type AppDb } from './persistence'

export type GetThreadInput = {
  threadId: number
}

export type GetThreadDeps = {
  db: AppDb
}

/**
 * Lädt einen Thread mit Autor per ID. Gelöschte Beiträge kommen ohne Titel und Text: Die
 * Beitragsseite sagt dann, dass er gelöscht wurde, statt ihn für unbekannt zu halten. In der
 * Datenbank bleibt beides.
 */
export async function getThread(
  input: GetThreadInput,
  deps: GetThreadDeps,
): Promise<ThreadWithAuthor> {
  const row = await findThreadWithAuthor(deps.db, input.threadId)
  if (!row) throw new ThreadError('thread_not_found')
  const { thread, author } = row
  return {
    ...thread,
    ...(thread.deletedAt !== null ? { title: null, body: null } : {}),
    author: threadAuthor(thread, author),
  }
}
