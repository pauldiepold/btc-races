/** Nur zum Auflösen, die Adresse wird nie aufgerufen. */
const BASE = 'http://app.invalid'

/** Seiten auf dem Weg zum Login. Eingeloggt führen sie nur weiter. */
const LOGIN_PAGES = ['/login', '/link-gesendet']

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
  if (LOGIN_PAGES.includes(pathname)) return undefined
  return pathname + search + hash
}

/** Weg zum Login, der danach auf die Seite `from` zurückführt. Von den Login-Seiten aus bleibt das Ziel das alte. */
export function loginPath(from: { path: string, fullPath: string, query: Record<string, unknown> }): string {
  const target = LOGIN_PAGES.includes(from.path) ? safeRedirectPath(from.query.redirect) : from.fullPath
  return target ? `/login?redirect=${encodeURIComponent(target)}` : '/login'
}
