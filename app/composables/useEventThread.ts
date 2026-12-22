import type { CommentWithAuthor, Thread } from '~~/shared/types/threads'
import { countComments } from '~~/shared/utils/comment-preview'

interface EventThreadData {
  thread: Thread
  /** Aufsteigend, älteste zuerst. */
  comments: CommentWithAuthor[]
}

/**
 * Thread und Kommentare eines Events, login-pflichtig. Event-Seite und Kommentar-Seite
 * teilen sich den Cache. Vor dem Rendern auf `loaded` warten.
 */
export function useEventThread(eventId: string) {
  // useRequestFetch statt $fetch: reicht beim SSR den Session-Cookie weiter.
  const requestFetch = useRequestFetch()

  async function load(): Promise<EventThreadData> {
    const thread = await requestFetch<Thread>(`/api/events/${eventId}/thread`)
    const comments = await requestFetch<CommentWithAuthor[]>(`/api/threads/${thread.id}/comments`)
    return { thread, comments }
  }

  const key = `event-thread-${eventId}`
  const { fromCache, getCachedData, createReload } = useEventCache<EventThreadData>(eventId, key)
  // `defer`: Wer den Chat öffnet, während die Vorschau noch lädt, wartet auf dieselbe Anfrage.
  const loaded = useAsyncData(key, load, { getCachedData, dedupe: 'defer' })
  const { data, error, status, refresh } = loaded

  const thread = computed(() => data.value?.thread ?? null)
  const comments = computed<CommentWithAuthor[]>({
    get: () => data.value?.comments ?? [],
    set: (value) => {
      if (data.value) data.value = { ...data.value, comments: value }
    },
  })
  const commentCount = computed(() => countComments(comments.value))

  const reload = createReload(load)

  return { loaded, thread, comments, commentCount, error, status, refresh, reload, fromCache }
}
