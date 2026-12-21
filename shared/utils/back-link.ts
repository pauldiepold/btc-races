export interface BackLinkTarget {
  to: string
  label: string
}

export type BackLink
  = | { kind: 'history', label: string }
    | { kind: 'fallback', to: string, label: string }

/** Erste Pfad-Segmente, die keine Event-Detailseite sind. */
const RESERVED_SEGMENTS = new Set([
  'anmeldungen',
  'anmeldung-bestaetigt',
  'admin',
  'beitraege',
  'events',
  'installieren',
  'link-gesendet',
  'login',
  'profil',
  'superuser',
])

function pathOf(url: string): string {
  return url.split(/[?#]/)[0] || '/'
}

function labelForPrevious(previous: string): string | null {
  const path = pathOf(previous)
  if (path === '/') return 'Alle Events'
  if (path === '/beitraege') return 'Beiträge'
  if (/^\/beitraege\/[^/]+$/.test(path)) return 'Zurück zum Beitrag'
  if (path === '/anmeldungen') return 'Meine Anmeldungen'
  if (path === '/profil') return 'Profil'
  const eventMatch = /^\/([^/]+)$/.exec(path)
  if (eventMatch && !RESERVED_SEGMENTS.has(eventMatch[1]!)) return 'Zurück zum Event'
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
}): BackLink {
  const { previous, current, fallback } = input
  const fallbackLink: BackLink = { kind: 'fallback', to: fallback.to, label: fallback.label }

  if (!previous || !previous.startsWith('/') || previous.startsWith('//')) return fallbackLink
  if (pathOf(previous) === pathOf(current)) return fallbackLink

  const label = labelForPrevious(previous)
  return label ? { kind: 'history', label } : fallbackLink
}
