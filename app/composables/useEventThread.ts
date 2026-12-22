import type { CommentWithAuthor, Thread } from '~~/shared/types/threads'
import { createLatestLoader } from '~~/shared/utils/latest-loader'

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

  const loaded = useAsyncData(`event-thread-${eventId}`, load)
  const { data, error, status, refresh } = loaded

  const thread = computed(() => data.value?.thread ?? null)
  const comments = computed<CommentWithAuthor[]>({
    get: () => data.value?.comments ?? [],
    set: (value) => {
      if (data.value) data.value = { ...data.value, comments: value }
    },
  })
  const commentCount = computed(() => comments.value.filter(c => !c.deletedAt).length)

  // Anders als `refresh` behält das bei einem Fehler (Funkloch) den alten Stand.
  const reload = createLatestLoader({
    load,
    apply: (fresh) => { data.value = fresh },
  })

  return { loaded, thread, comments, commentCount, error, status, refresh, reload }
}
