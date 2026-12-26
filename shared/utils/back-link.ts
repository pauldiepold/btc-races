import { ADMIN_PAGES } from './admin/admin-pages'
import { isLoginPage } from './auth/login-redirect'
import { classifyPath, EDIT_THREAD_SEGMENT, PAST_EVENTS_PATH, PAST_REGISTRATIONS_PATH, WRITE_THREAD_PATH } from './route-class'

export interface BackLinkTarget {
  to: string
  label: string
}

export type BackLink
  = | { kind: 'history', label: string }
    | { kind: 'fallback', to: string, label: string }

function pathOf(url: string): string {
  return url.split(/[?#]/)[0] || '/'
}

/** Vergleicht zwei Pfade ohne Query/Hash; `false`, wenn `url` fehlt. */
export function isSamePath(url: string | null | undefined, path: string): boolean {
  return !!url && pathOf(url) === pathOf(path)
}

function labelForPrevious(previous: string): string | null {
  const route = classifyPath(previous)
  if (route.kind === 'home') return 'Events'
  if (route.kind === 'event-detail') return 'Zurück zum Event'
  if (route.kind === 'event-comments') return 'Zurück zu den Kommentaren'
  if (route.kind !== 'reserved') return null
  if (isSamePath(previous, PAST_EVENTS_PATH)) return 'Vergangene Events'
  if (isSamePath(previous, PAST_REGISTRATIONS_PATH)) return 'Vergangene Anmeldungen'
  if (route.segment === 'beitraege') {
    if (route.depth === 1) return 'Beiträge'
    if (isSamePath(previous, WRITE_THREAD_PATH)) return 'Neuer Beitrag'
    if (route.depth === 2) return 'Zurück zum Beitrag'
    if (route.depth === 3 && pathOf(previous).endsWith(`/${EDIT_THREAD_SEGMENT}`)) return 'Beitrag bearbeiten'
  }
  if (route.segment === 'admin') return ADMIN_PAGES.find(page => isSamePath(previous, page.path))?.label ?? null
  if (route.depth === 1 && route.segment === 'anmeldungen') return 'Meine Anmeldungen'
  if (route.depth === 1 && route.segment === 'profil') return 'Profil'
  return null
}

/**
 * Entscheidet, wohin „Zurück“ führt: echtes History-Zurück, wenn es einen
 * bekannten In-App-Vorgänger gibt, sonst Sprung zum hierarchischen Fallback.
 */
export function resolveBackLink(input: {
  previous: string | null | undefined
  current: string
  fallback: BackLinkTarget
  loggedIn?: boolean
}): BackLink {
  const { previous, current, fallback, loggedIn = false } = input
  const fallbackLink: BackLink = { kind: 'fallback', to: fallback.to, label: fallback.label }

  if (!previous || !previous.startsWith('/') || previous.startsWith('//')) return fallbackLink
  if (pathOf(previous) === pathOf(current)) return fallbackLink
  // Eingeloggt leitet eine Login-Seite gleich weiter, meist wieder hierher.
  if (loggedIn && isLoginPage(previous)) return fallbackLink
  // Von der eigenen Unterseite hierher (Kommentare → Event): Deren Zurück führt hierher,
  // mit History-Zurück ginge es im Kreis.
  if (pathOf(previous).startsWith(`${pathOf(current)}/`)) return fallbackLink

  const label = labelForPrevious(previous)
  return label ? { kind: 'history', label } : fallbackLink
}
