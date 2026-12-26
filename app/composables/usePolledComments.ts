import type { MaybeRefOrGetter, Ref } from 'vue'
import type { CommentWithAuthor } from '~~/shared/types/threads'
import { commentCursor, mergeComments } from '~~/shared/utils/threads/comment-polling'

/**
 * Live-Aktualisierung der Kommentare per Polling (`usePolling`). Holt nur die seit
 * dem letzten Stand neuen Kommentare (`since`-Delta) und merged sie in den
 * übergebenen Ref.
 *
 * Mutiert nur `comments` — bewusst **kein** Auto-Scroll: das bleibt Mount und
 * eigenem Senden vorbehalten.
 */
export function usePolledComments(
  threadId: MaybeRefOrGetter<number | string | null>,
  comments: Ref<CommentWithAuthor[]>,
  options: { intervalMs?: number } = {},
) {
  usePolling(async () => {
    const id = toValue(threadId)
    if (id == null) return
    try {
      const fresh = await $fetch<CommentWithAuthor[]>(`/api/threads/${id}/comments`, {
        query: { since: commentCursor(comments.value ?? [])?.toISOString() },
      })
      if (fresh.length) comments.value = mergeComments(comments.value ?? [], fresh)
    }
    catch {
      // Polling ist best-effort — Fehler still verschlucken, nächster Tick versucht es erneut.
    }
  }, options)
}
