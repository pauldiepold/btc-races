import type { ThreadListItem } from '~~/shared/types/threads'

/** Fester Schlüssel, damit andere Seiten die Liste im Speicher finden. */
export const THREAD_LIST_KEY = 'thread-list'

/** Nach dem Löschen eines Beitrags: Seine Zeile fehlt sofort, nicht erst nach dem nächsten Neuladen. */
export function removeFromThreadList(id: number) {
  changeCachedData<ThreadListItem[]>(useNuxtApp(), THREAD_LIST_KEY, threads => threads.filter(thread => thread.id !== id))
}

/**
 * Die Beiträge-Liste mit allen Räumen, im Speicher gehalten wie die Eventlisten. Sie lädt auch
 * neu, wenn die App wieder nach vorn kommt. Nach eigenen Änderungen `update` aufrufen.
 * `today` ist der Bezug für „Gestern“ und Wochentage. Vor dem Rendern auf `loaded` warten.
 */
export function useThreadList() {
  const { data: threads, ...list } = useCachedList<ThreadListItem[]>({
    key: THREAD_LIST_KEY,
    url: '/api/threads',
    staleTitle: 'Beiträge konnten nicht aktualisiert werden',
    reloadOnForeground: true,
  })
  return { ...list, threads, today: useToday() }
}
