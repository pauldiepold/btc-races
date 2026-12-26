import { editEventPath } from '~~/shared/utils/event/event-form'
import { eventCommentsPath } from '~~/shared/utils/threads/thread-reference'

/**
 * Hält Daten eines Events im Speicher, solange man zwischen seinen Seiten (Detail,
 * Kommentare, Bearbeiten) wechselt: Beim schnellen Zurück aus einem noch ladenden Chat stünde die
 * Event-Seite sonst leer da.
 */
export function useEventCache<T>(eventId: string, key: string) {
  return useRouteCache<T>(key, [`/${eventId}`, eventCommentsPath(eventId), editEventPath(eventId)])
}
