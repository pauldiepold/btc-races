import type { CommentWithAuthor, ThreadListItem, ThreadWithAuthor } from '~~/shared/types/threads'
import { countComments } from '~~/shared/utils/threads/comment-preview'
import { createLatestLoader } from '~~/shared/utils/latest-loader'
import { editThreadPath, postPath } from '~~/shared/utils/threads/thread-reference'

interface ThreadPostData {
  thread: ThreadWithAuthor
  /** Aufsteigend, älteste zuerst. */
  comments: CommentWithAuthor[]
}

/**
 * Ein Beitrag samt Kommentaren für seine Seiten. Kommt man aus der Liste, ist `post` schon mit
 * deren Stand da, während `thread` und die Kommentare laden. Ein gelöschter Beitrag kommt ohne
 * Titel, Text und Kommentare an (`deletedAt`). Vor dem Rendern auf `loaded` warten.
 * Mit `lazy: false` ist `thread` danach da, sofern das Laden nicht gescheitert ist.
 */
export function useThreadPost(id: string, { lazy = true } = {}) {
  const nuxtApp = useNuxtApp()
  // useRequestFetch statt $fetch: reicht beim SSR den Session-Cookie weiter.
  const requestFetch = useRequestFetch()

  async function load(): Promise<ThreadPostData> {
    const [thread, comments] = await Promise.all([
      requestFetch<ThreadWithAuthor>(`/api/threads/${id}`),
      requestFetch<CommentWithAuthor[]>(`/api/threads/${id}/comments`),
    ])
    return { thread, comments }
  }

  // `forward` heißt: mit Zurück wieder hier. Die gemerkte Scroll-Position braucht die fertige
  // Seite, daher auf die Daten warten. Sonst steht die Seite sofort da.
  const returning = import.meta.client && !!window.history.state?.forward
  const listed = returning
    ? undefined
    : readCachedData<ThreadListItem[]>(nuxtApp, THREAD_LIST_KEY)?.find(item => !item.event && String(item.id) === id)

  const key = `thread-post-${id}`
  const { fromCache, getCachedData, createReload } = useRouteCache<ThreadPostData>(key, [postPath(id), editThreadPath(id)])
  const loaded = useAsyncData(key, load, { lazy: lazy && !returning, getCachedData })
  const { data, error, status, refresh } = loaded

  const thread = computed(() => data.value?.thread ?? null)
  const post = computed<ThreadWithAuthor | null>(() => thread.value ?? listed ?? null)
  const comments = computed<CommentWithAuthor[]>({
    get: () => data.value?.comments ?? [],
    set: (value) => {
      if (data.value) data.value = { ...data.value, comments: value }
    },
  })
  const commentCount = computed(() => data.value ? countComments(comments.value) : listed?.commentCount ?? 0)

  /** Unter dieser Adresse gibt es keinen Beitrag. 400: Sie enthält keine Zahl. */
  const isMissing = computed(() => [400, 404].includes(error.value?.statusCode ?? 0))

  const reload = createReload(load)

  /** Nur der Beitrag selbst: Die Kommentare holt das Polling, ein voller Stand könnte einen gerade gesendeten verdrängen. */
  const { catchUp: catchUpThread } = createLatestLoader({
    load: () => $fetch<ThreadWithAuthor>(`/api/threads/${id}`) as Promise<ThreadWithAuthor>,
    apply: (fresh) => {
      if (data.value) data.value = { ...data.value, thread: fresh }
    },
  })

  /** Nach dem Bearbeiten: Der neue Text steht sofort da, auch wenn das nächste Neuladen scheitert. */
  function applyEdit(content: { title: string, body: string }) {
    changeCachedData<ThreadPostData>(nuxtApp, key, current => ({
      ...current,
      thread: { ...current.thread, ...content, editedAt: new Date() },
    }))
  }

  return { loaded, thread, post, comments, commentCount, isMissing, status, refresh, reload, catchUpThread, fromCache, applyEdit }
}
