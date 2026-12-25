import { pathSegments } from './path-segments'
import type { UserRole } from './thread-rules'

export interface AdminPage {
  path: string
  label: string
  /** Kleinste Rolle, die die Seite öffnen darf. */
  role: 'admin' | 'superuser'
}

/** Die Seiten der Verwaltung, in der Reihenfolge von Profil und Benutzermenü. */
export const ADMIN_PAGES = [
  { path: '/admin/ladv-todos', label: 'LADV-Todos', role: 'admin' },
  { path: '/admin/orte', label: 'Orte', role: 'admin' },
  { path: '/admin/mitglieder', label: 'Mitglieder', role: 'superuser' },
  { path: '/admin/versand', label: 'Versand', role: 'superuser' },
  { path: '/admin/system', label: 'System', role: 'admin' },
] as const satisfies readonly AdminPage[]

/** Die Verwaltungsseite zu einer Adresse, auch für alles unterhalb davon. */
function adminPageOf(path: string): AdminPage | undefined {
  const [area, page] = pathSegments(path)
  return ADMIN_PAGES.find(entry => entry.path === `/${area}/${page}`)
}

/**
 * Darf jemand mit dieser Rolle die Adresse öffnen? Ohne Rolle: Gast. Außerhalb der Verwaltung
 * immer `true`, den Login verlangt die Middleware. Jeder Endpunkt prüft die Rolle zusätzlich selbst.
 */
export function canOpenPath(path: string, role: UserRole | null | undefined): boolean {
  if (pathSegments(path)[0] !== 'admin') return true
  if (role === 'superuser') return true
  return role === 'admin' && adminPageOf(path)?.role !== 'superuser'
}
