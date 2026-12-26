import { isSamePath } from './back-link'
import { safeRedirectPath } from './auth/login-redirect'

/** Alles andere als 404 ist ein Fehler der App. Vom Server kommt der Status auch als Text an. */
export function isNotFound(error: { status?: unknown, statusCode?: unknown } | null | undefined): boolean {
  return Number(error?.statusCode ?? error?.status) === 404
}

/** Adresse in der App, von der aus der Browser dieses Dokument geladen hat. */
function pathFromReferrer(referrer: string, origin: string): string | undefined {
  if (!URL.canParse(referrer)) return undefined
  const url = new URL(referrer)
  return url.origin === origin ? url.pathname + url.search : undefined
}

/**
 * Führt Zurück von der Fehlerseite auf eine brauchbare Seite der App? Eine unbekannte Adresse
 * lädt der Browser ganz neu, der Router kennt den Vorgänger dann nicht. Dafür der `referrer`,
 * den auch ein neuer Tab hat, aber ohne Verlauf.
 */
export function hasPreviousPage(input: {
  /** `history.state.back` von Vue Router. */
  routerBack: string | null | undefined
  referrer: string
  origin: string
  historyLength: number
  current: string
}): boolean {
  const { routerBack, referrer, origin, historyLength, current } = input
  if (historyLength < 2) return false
  // Login-Seiten fallen dabei heraus: Eingeloggt führten sie gleich wieder hierher.
  const previous = safeRedirectPath(routerBack ?? pathFromReferrer(referrer, origin))
  return !!previous && !isSamePath(previous, current)
}
