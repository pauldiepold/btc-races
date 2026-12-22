import { isSamePath } from '~~/shared/utils/back-link'

/**
 * Hält Daten eines Events im Speicher, solange man zwischen seinen Seiten (Detail,
 * Kommentare) wechselt: Beim schnellen Zurück aus einem noch ladenden Chat stünde die
 * Event-Seite sonst leer da. Verlässt man das Event, wird aufgeräumt; der nächste Besuch
 * (vielleicht nach einem Login-Wechsel) lädt neu.
 */
export function useEventCache<T>(eventId: string, key: string) {
  const router = useRouter()

  onScopeDispose(() => {
    if (import.meta.server) return
    const { path } = router.currentRoute.value
    if (!isSamePath(path, `/${eventId}`) && !isSamePath(path, eventCommentsPath(eventId))) dropCachedData(key)
  })

  return useDataCache<T>(key)
}
