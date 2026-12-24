import { isSamePath } from '~~/shared/utils/back-link'

/**
 * Wie `useDataCache`, räumt aber auf, sobald man die genannten Seiten verlässt. So bleiben die
 * Daten beim Wechsel zwischen ihnen da, und der nächste Besuch (vielleicht nach einem
 * Login-Wechsel) lädt neu.
 */
export function useRouteCache<T>(key: string, paths: string[]) {
  const router = useRouter()

  onScopeDispose(() => {
    if (import.meta.server) return
    const { path } = router.currentRoute.value
    if (!paths.some(kept => isSamePath(path, kept))) dropCachedData(key)
  })

  return useDataCache<T>(key)
}
