import { pathSegments } from '../path-segments'

/** Nur zum Auflösen, die Adresse wird nie aufgerufen. */
const BASE = 'http://app.invalid'

const REFUSED_LOGIN_PATH = '/login/abgelaufen'

/**
 * Seiten auf dem Weg zum Login. Öffentlich und nie Rücksprungziel: Eingeloggt hat man dort nichts zu tun.
 * `/login` leitet nur noch zur Startseite weiter (`routeRules`).
 */
const LOGIN_PAGES = ['/login', '/link-gesendet', REFUSED_LOGIN_PATH]

const isStartPage = (address: string) => pathSegments(address).length === 0

/** Pfad oder ganze Adresse. Die Startseite gehört dazu, wenn sie ein Ziel mitbekommen hat (`/?redirect=…`). */
export function isLoginPage(address: string): boolean {
  if (LOGIN_PAGES.includes(`/${pathSegments(address).join('/')}`)) return true
  const { pathname, searchParams } = new URL(address, BASE)
  return isStartPage(pathname) && searchParams.has('redirect')
}

/**
 * Rücksprungziel nach dem Login, falls es in der App liegt, sonst `undefined`. Aufgelöst wie im
 * Browser: Der liest `/\fremd.example` und `/<Tab>/fremd.example` als fremde Adresse.
 */
export function safeRedirectPath(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.startsWith('/')) return undefined
  let url: URL
  try {
    url = new URL(value, BASE)
  }
  catch {
    return undefined
  }
  const { origin, pathname, search, hash } = url
  // Aus `/.//fremd.example` wird erst beim Auflösen `//fremd.example`.
  if (origin !== BASE || pathname.startsWith('//')) return undefined
  if (isLoginPage(pathname + search)) return undefined
  return pathname + search + hash
}

/**
 * Weg zum Login auf der Startseite, der danach auf die Seite `from` zurückführt. Von den Login-Seiten
 * aus bleibt das Ziel das alte. Die Startseite selbst ist nie ein Ziel, dort bleibt man einfach.
 */
export function loginPath(from: { path: string, fullPath: string, query: Record<string, unknown> }): string {
  if (isStartPage(from.path)) return from.fullPath
  const target = isLoginPage(from.path) ? safeRedirectPath(from.query.redirect) : from.fullPath
  if (!target) return '/'
  return isStartPage(target) ? target : `/?redirect=${encodeURIComponent(target)}`
}

/** Begrüßung der Startseite: ihr Text und das Ziel nach dem Login. Ohne eigenes Ziel gelten die Filter weiter. */
export function guestStart(
  { fullPath, query }: { fullPath: string, query: Record<string, unknown> },
): { text: string, redirect: string | undefined } {
  const target = safeRedirectPath(query.redirect)
  return {
    text: target && !isStartPage(target)
      ? 'Logge dich ein, dann geht es direkt weiter.'
      : 'Trainings, Wettkämpfe und Anmeldungen für unsere Mitglieder.',
    redirect: target ?? filteredStartPage(fullPath),
  }
}

function filteredStartPage(fullPath: string): string | undefined {
  const { pathname, searchParams } = new URL(fullPath, BASE)
  searchParams.delete('redirect')
  // Nicht `size`: Das kennt Safari erst ab Version 17.
  const filters = searchParams.toString()
  return filters ? safeRedirectPath(`${pathname}?${filters}`) : undefined
}

/** Das Ziel nach dem Login als Query, damit es bleibt, wenn Filter die Adresse neu schreiben. */
export function keptRedirect(query: Record<string, unknown>): { redirect?: string } {
  const redirect = safeRedirectPath(query.redirect)
  return redirect ? { redirect } : {}
}

export interface RefusedLogin {
  /** `inactive`: Der Link gilt, die Mitgliedschaft nicht mehr. */
  reason: 'expired' | 'inactive'
  /** Den Link hat die iPhone-App angefordert, geöffnet hat ihn der Browser. */
  fromApp: boolean
}

/** Seite nach einem Login-Link, der nicht zum Login führt. */
export function refusedLoginPath(
  { reason, fromApp = false, redirect }: { reason: RefusedLogin['reason'], fromApp?: boolean, redirect?: unknown },
): string {
  const query = new URLSearchParams()
  if (reason === 'inactive') query.set('grund', 'inaktiv')
  if (fromApp) query.set('app', '1')
  const target = safeRedirectPath(redirect)
  if (target) query.set('redirect', target)
  const search = query.toString()
  return search ? `${REFUSED_LOGIN_PATH}?${search}` : REFUSED_LOGIN_PATH
}

/** Gegenstück zu `refusedLoginPath`. Das Ziel liest `loginPath`. */
export function readRefusedLogin(query: Record<string, unknown>): RefusedLogin {
  return {
    reason: query.grund === 'inaktiv' ? 'inactive' : 'expired',
    fromApp: query.app === '1',
  }
}
