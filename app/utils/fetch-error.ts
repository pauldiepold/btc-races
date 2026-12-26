import { FOREIGN_LINK_MESSAGE } from '~~/shared/utils/location/locations'
import { REGISTRATION_LOCK_MESSAGES } from '~~/shared/utils/registration/registration'

const DEFAULT_MESSAGE = 'Ein Fehler ist aufgetreten.'

/**
 * Domain-Fehlercodes des Threads-, des Events- und des Orte-Moduls (server/threads/errors.ts,
 * server/events/errors.ts, server/locations/errors.ts). Der Server liefert den Code als `statusMessage`; hier wird
 * er nutzerfreundlich übersetzt.
 */
const DOMAIN_ERROR_MESSAGES: Record<string, string> = {
  forbidden: 'Dafür fehlt dir die Berechtigung.',
  room_not_found: 'Dieser Raum existiert nicht.',
  thread_not_found: 'Dieser Beitrag wurde nicht gefunden.',
  thread_deleted: 'Dieser Beitrag wurde gelöscht.',
  comment_not_found: 'Dieser Kommentar wurde nicht gefunden.',
  comment_deleted: 'Dieser Kommentar wurde gelöscht.',
  comment_too_long: 'Der Kommentar ist zu lang.',
  reply_target_not_found: 'Der Kommentar, auf den du antwortest, wurde nicht gefunden.',
  emoji_not_allowed: 'Mit diesem Emoji kannst du nicht reagieren.',
  thread_too_long: 'Titel oder Text sind zu lang.',
  event_not_found: 'Dieses Event wurde nicht gefunden.',
  event_not_cancelled: 'Das Event ist nicht mehr abgesagt.',
  priority_not_allowed: 'Die Priorität können nur Coaches setzen.',
  date_required: 'Das Event braucht ein Datum.',
  date_in_past: 'Das Datum liegt in der Vergangenheit.',
  ladv_cancelled: 'Der Wettkampf ist in LADV abgesagt.',
  invalid_times: 'Das Ende muss am selben Tag nach dem Start liegen.',
  invalid_last_day: 'Der letzte Tag muss nach dem ersten liegen.',
  last_day_with_times: 'Ein mehrtägiges Event hat keine Uhrzeiten.',
  location_not_found: 'Diesen Ort gibt es nicht mehr.',
  location_name_required: 'Der Name fehlt.',
  location_name_taken: 'Einen Ort mit diesem Namen gibt es schon.',
  suggestion_already_used: 'Diesen Vorschlag hat schon jemand übernommen.',
  invalid_maps_link: FOREIGN_LINK_MESSAGE,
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
      return DOMAIN_ERROR_MESSAGES[msg] ?? msg
    }
  }
  return fallback
}

/**
 * Codes und Meldungen des Anmelde-Moduls (server/registration/errors.ts), die ein Mitglied
 * treffen können. Alles andere ist nicht für Mitglieder formuliert.
 */
const REGISTRATION_ERROR_MESSAGES = new Map([
  ['deadline_expired', 'Die Meldefrist ist inzwischen abgelaufen.'],
  ['already_registered', 'Du bist schon angemeldet.'],
  ['no_ladv_startpass', 'Du hast keinen gültigen LADV-Startpass. Wende dich an den Vorstand.'],
  // Die Anmelde-Sperre kommt schon als fertige Meldung.
  ...Object.values(REGISTRATION_LOCK_MESSAGES).map(message => [message, message] as const),
])

function registrationErrorCode(err: unknown) {
  return (err as { data?: { message?: unknown } } | null | undefined)?.data?.message
}

export function registrationErrorMessage(err: unknown, fallback: string): string {
  return REGISTRATION_ERROR_MESSAGES.get(registrationErrorCode(err) as string) ?? fallback
}

/** „Person anmelden“ und Coach-Ansicht: Die Fehler betreffen die ausgewählte Person, nicht den Admin selbst. */
export function adminRegistrationErrorMessage(
  err: unknown,
  name: string,
  fallback: string = 'Die Anmeldung hat nicht geklappt. Versuche es noch einmal.',
): string {
  switch (registrationErrorCode(err)) {
    case 'already_registered': return `${name} ist schon angemeldet.`
    case 'no_ladv_startpass': return `${name} hat keinen LADV-Startpass.`
    case 'inactive_member': return `${name} ist kein aktives Mitglied.`
    // Bestehende Anmeldungen dürfen Admins auch hier noch ändern.
    case REGISTRATION_LOCK_MESSAGES.event_canceled: return 'Das Event wurde abgesagt. Neu anmelden ist nicht mehr möglich.'
    default: return registrationErrorMessage(err, fallback)
  }
}

/** Für die direkte Antwort: `already_registered` heißt dort nur, dass es schon eine gibt, auch ein „Nein“. */
export function answerErrorMessage(err: unknown): string {
  return registrationErrorCode(err) === 'already_registered'
    ? 'Für dich gibt es schon eine Antwort. Tippe noch einmal, um sie zu ändern.'
    : registrationErrorMessage(err, 'Deine Antwort wurde nicht gespeichert')
}

/** Zusatz zur Erfolgsmeldung, wenn das Speichern klappte, das Neuladen danach aber nicht. */
export const STALE_PAGE_HINT = 'Die Seite zeigt noch den alten Stand. Lade sie neu, sobald du wieder Netz hast.'
