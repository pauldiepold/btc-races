import type { Commitment } from '~~/shared/types/events'
import type { CommentWithAuthor, Thread } from '~~/shared/types/threads'
import { countComments } from '~~/shared/utils/threads/comment-preview'

interface EventThreadData {
  thread: Thread
  /** Aufsteigend, älteste zuerst. */
  comments: CommentWithAuthor[]
  /** Älteste zuerst. */
  commitments: Commitment[]
}

/**
 * Thread, Kommentare und Zusagen eines Events, login-pflichtig. Event-Seite und Kommentar-Seite
 * teilen sich den Cache. Vor dem Rendern auf `loaded` warten.
 */
export function useEventThread(eventId: string) {
  // useRequestFetch statt $fetch: reicht beim SSR den Session-Cookie weiter.
  const requestFetch = useRequestFetch()

  async function loadComments() {
    const thread = await requestFetch<Thread>(`/api/events/${eventId}/thread`)
    const comments = await requestFetch<CommentWithAuthor[]>(`/api/threads/${thread.id}/comments`)
    return { thread, comments }
  }

  /** Die Zusagen sind nur Beiwerk: Scheitert ihre Abfrage, bleibt der letzte Stand. */
  async function loadCommitments(): Promise<Commitment[]> {
    try {
      return await requestFetch<Commitment[]>(`/api/events/${eventId}/commitments`)
    }
    catch {
      return data.value?.commitments ?? []
    }
  }

  async function load(): Promise<EventThreadData> {
    const [thread, commitments] = await Promise.all([loadComments(), loadCommitments()])
    return { ...thread, commitments }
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
  const commitments = computed(() => data.value?.commitments ?? [])
  const commentCount = computed(() => countComments(comments.value))

  const reload = createReload(load)

  async function refreshCommitments() {
    const fresh = await loadCommitments()
    if (data.value) data.value = { ...data.value, commitments: fresh }
  }

  return { loaded, thread, comments, commitments, refreshCommitments, commentCount, error, status, refresh, reload, fromCache }
}
