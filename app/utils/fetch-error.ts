import { REGISTRATION_LOCK_MESSAGES } from '~~/shared/utils/registration'

const DEFAULT_MESSAGE = 'Ein Fehler ist aufgetreten.'

/**
 * Domain-Fehlercodes des Threads-Moduls (siehe server/threads/errors.ts). Der
 * Server liefert den Code als `statusMessage`; hier wird er nutzerfreundlich
 * übersetzt.
 */
const THREAD_ERROR_MESSAGES: Record<string, string> = {
  forbidden: 'Dafür fehlt dir die Berechtigung.',
  room_not_found: 'Dieser Raum existiert nicht.',
  thread_not_found: 'Dieser Beitrag wurde nicht gefunden.',
  thread_deleted: 'Dieser Beitrag wurde gelöscht.',
  comment_not_found: 'Dieser Kommentar wurde nicht gefunden.',
  comment_too_long: 'Der Kommentar ist zu lang.',
  thread_too_long: 'Titel oder Text sind zu lang.',
  event_not_found: 'Dieses Event wurde nicht gefunden.',
}

/**
 * Nutzerfreundliche Meldung aus einem `$fetch`-Fehler: bevorzugt die
 * Server-Meldung (`data.message` / `data.statusMessage`), nicht die rohe
 * FetchError-Message ("[POST] /api/…: 422 …").
 */
export function fetchErrorMessage(err: unknown, fallback: string = DEFAULT_MESSAGE): string {
  const data = (err as { data?: { message?: unknown, statusMessage?: unknown } } | null | undefined)?.data
  for (const candidate of [data?.message, data?.statusMessage]) {
    if (typeof candidate === 'string' && candidate.trim()) {
      const msg = candidate.trim()
      return THREAD_ERROR_MESSAGES[msg] ?? msg
    }
  }
  return fallback
}

/** Meldung der Anmelde-Sperre, falls der Server deshalb abgelehnt hat. Alle anderen Codes sind nicht für Mitglieder formuliert. */
export function registrationLockMessage(err: unknown): string | undefined {
  const message = (err as { data?: { message?: unknown } } | null | undefined)?.data?.message
  return Object.values(REGISTRATION_LOCK_MESSAGES).find(m => m === message)
}
