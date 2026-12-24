import type { SystemStatus } from '~~/shared/types/system'

const KEY = 'system-status'

/**
 * Stand der Seite „System“, im Speicher gehalten wie eine Liste. Er lädt auch neu, wenn die App
 * wieder nach vorn kommt. `today` ist der Bezug für „heute“ und „gestern“. Vor dem Rendern auf
 * `loaded` warten.
 */
export function useSystemStatus() {
  const nuxtApp = useNuxtApp()
  const { data: systemStatus, ...list } = useCachedList<SystemStatus>({
    key: KEY,
    url: '/api/admin/system-status',
    staleTitle: 'System konnte nicht aktualisiert werden',
    reloadOnForeground: true,
  })

  /** Übernimmt, was eine Aktion gerade geändert hat, auch wenn das Neuladen danach scheitert. */
  function change(changes: Partial<SystemStatus>) {
    changeCachedData<SystemStatus>(nuxtApp, KEY, current => ({ ...current, ...changes }))
  }

  return { ...list, systemStatus, change, today: useToday() }
}
