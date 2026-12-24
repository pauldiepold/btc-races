import { pathSegments } from './path-segments'

/** Nur zum Auflösen, die Adresse wird nie aufgerufen. */
const BASE = 'http://app.invalid'

const REFUSED_LOGIN_PATH = '/login/abgelaufen'

/** Seiten auf dem Weg zum Login. Öffentlich und nie Rücksprungziel: Eingeloggt hat man dort nichts zu tun. */
const LOGIN_PAGES = ['/login', '/link-gesendet', REFUSED_LOGIN_PATH]

export function isLoginPage(path: string): boolean {
  return LOGIN_PAGES.includes(`/${pathSegments(path).join('/')}`)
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
  if (isLoginPage(pathname)) return undefined
  return pathname + search + hash
}

/** Weg zum Login, der danach auf die Seite `from` zurückführt. Von den Login-Seiten aus bleibt das Ziel das alte. */
export function loginPath(from: { path: string, fullPath: string, query: Record<string, unknown> }): string {
  const target = isLoginPage(from.path) ? safeRedirectPath(from.query.redirect) : from.fullPath
  return target ? `/login?redirect=${encodeURIComponent(target)}` : '/login'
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
  return query.size > 0 ? `${REFUSED_LOGIN_PATH}?${query}` : REFUSED_LOGIN_PATH
}

/** Gegenstück zu `refusedLoginPath`. Das Ziel liest `loginPath`. */
export function readRefusedLogin(query: Record<string, unknown>): RefusedLogin {
  return {
    reason: query.grund === 'inaktiv' ? 'inactive' : 'expired',
    fromApp: query.app === '1',
  }
}
