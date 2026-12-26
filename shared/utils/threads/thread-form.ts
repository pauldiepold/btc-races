import type { RoomSlug } from '../../types/threads'
import type { Access } from '../member/permissions'
import { isAnnouncementRoom, ROOMS, type Room } from './rooms'
import { WRITE_THREAD_PATH } from '../route-class'
import { emptyThreadFilter, threadFilterQuery } from './thread-filter'
import { canCreateThread } from './thread-rules'

/** Dieselben Grenzen prüft der Server. */
export const THREAD_TITLE_MAX_LENGTH = 200
export const THREAD_BODY_MAX_LENGTH = 5000

export interface ThreadFormValues {
  roomSlug: RoomSlug | null
  title: string
  body: string
}

/** Titel und Text eines Beitrags. */
export type ThreadText = Pick<ThreadFormValues, 'title' | 'body'>

/** Leerraum am Rand zählt nicht, der Server schneidet ihn ab. */
export function isSameThreadText(a: ThreadText, b: ThreadText): boolean {
  return a.title.trim() === b.title.trim() && a.body.trim() === b.body.trim()
}

/**
 * Hauptbutton beim Schreiben und Bearbeiten: Er sagt, was noch fehlt, der erste zutreffende Fall
 * gilt. `saved` ist beim Bearbeiten der gespeicherte Stand.
 */
export function threadFormAction(
  values: ThreadFormValues,
  saved?: ThreadText,
): { label: string, disabled: boolean } {
  const title = values.title.trim()
  const body = values.body.trim()
  const excess = body.length - THREAD_BODY_MAX_LENGTH

  if (!values.roomSlug) return { label: 'Wähle einen Raum', disabled: true }
  if (!title) return { label: 'Titel fehlt', disabled: true }
  if (!body) return { label: 'Text fehlt', disabled: true }
  if (excess > 0) return { label: `Text ist ${excess} Zeichen zu lang`, disabled: true }
  if (saved) {
    return { label: 'Änderungen speichern', disabled: isSameThreadText(values, saved) }
  }
  return { label: isAnnouncementRoom(values.roomSlug) ? 'An alle veröffentlichen' : 'Veröffentlichen', disabled: false }
}

/** Räume, in denen man Beiträge schreiben darf, in Anzeige-Reihenfolge. */
export function writableRooms(user: Access | null | undefined): Room[] {
  return user ? ROOMS.filter(room => canCreateThread(user, room)) : []
}

/** Vorauswahl beim Schreiben: nur der gefilterte Raum der Liste. Sonst ginge ein Versehen womöglich an alle. */
export function preselectedRoom(filtered: RoomSlug | null, user: Access | null | undefined): RoomSlug | null {
  return writableRooms(user).some(room => room.slug === filtered) ? filtered : null
}

/** Seite zum Schreiben mit dem gefilterten Raum der Liste. Gelesen wird er mit `parseThreadFilter`. */
export function writeThreadPath(room: RoomSlug | null): string {
  const query = new URLSearchParams(threadFilterQuery({ ...emptyThreadFilter, room })).toString()
  return query ? `${WRITE_THREAD_PATH}?${query}` : WRITE_THREAD_PATH
}
