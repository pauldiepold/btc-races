import type { NotificationSummary } from '~~/shared/types/notifications'

/**
 * Was im Versand wartet und zuletzt gescheitert ist, für das Profil und den Hinweis über der
 * Liste. Nur für Superuser. Überall nur Zusatz: Scheitert das Neuladen, gibt es keinen Toast.
 */
export function useNotificationSummary() {
  const { data: summary, ...rest } = useCachedList<NotificationSummary>({
    key: 'notification-summary',
    url: '/api/admin/notifications/summary',
    reloadOnForeground: true,
  })
  return { ...rest, summary }
}
