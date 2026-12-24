import type { NotificationJobListResponse } from '~~/shared/types/notifications'
import { compactQuery } from '~~/shared/utils/filter-query'
import type { NotificationJobFilter } from '~~/shared/utils/notification-job-filter'

const PAGE_SIZE = 20

/**
 * Versände zu einem Filter, neueste zuerst. Der Server filtert, deshalb liegt je Filter eine
 * eigene Liste im Speicher: Für einen anderen Filter neu aufrufen, also die Komponente neu
 * einhängen (`:key`). Nur für Superuser.
 */
export function useNotificationJobList({ state, type }: NotificationJobFilter) {
  const key = `notification-jobs:${state ?? ''}:${type ?? ''}`
  // Bleibt wie die Liste über den Seitenbesuch hinaus, sonst fehlten nach Zurück die älteren.
  const limit = useState(`${key}:limit`, () => PAGE_SIZE)

  const { data, reload, ...list } = useCachedList<NotificationJobListResponse>({
    key,
    url: '/api/admin/notifications',
    query: () => compactQuery({ state, type, limit: String(limit.value) }),
    staleTitle: 'Versand konnte nicht aktualisiert werden',
    reloadOnForeground: true,
  })

  const jobs = computed(() => data.value?.items ?? null)
  const total = computed(() => data.value?.total ?? null)
  const hasOlder = computed(() => !!jobs.value && jobs.value.length < total.value!)

  const loadingOlder = ref(false)
  /** Lädt die Liste um einen Schritt länger. `false`, wenn das scheitert. */
  async function loadOlder(): Promise<boolean> {
    if (loadingOlder.value) return true
    loadingOlder.value = true
    // Von dem aus, was zu sehen ist: Nach einem Fehler steht `limit` schon einen Schritt weiter.
    limit.value = (jobs.value?.length ?? 0) + PAGE_SIZE
    const loaded = await reload()
    loadingOlder.value = false
    return loaded
  }

  return { ...list, jobs, total, hasOlder, loadOlder, loadingOlder: readonly(loadingOlder) }
}
