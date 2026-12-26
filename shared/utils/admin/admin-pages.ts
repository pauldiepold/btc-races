import { pathSegments } from '../path-segments'
import { can, type Access, type Permission } from '../member/permissions'

export interface AdminPage {
  path: string
  label: string
  permission: Permission
}

/** Die Seiten der Verwaltung, in der Reihenfolge von Profil und Benutzermenü. */
export const ADMIN_PAGES = [
  { path: '/admin/ladv-todos', label: 'LADV-Todos', permission: 'registrations.manage' },
  { path: '/admin/orte', label: 'Orte', permission: 'locations.manage' },
  { path: '/admin/mitglieder', label: 'Mitglieder', permission: 'members.view' },
  { path: '/admin/versand', label: 'Versand', permission: 'notifications.manage' },
  { path: '/admin/system', label: 'System', permission: 'system.sync' },
] as const satisfies readonly AdminPage[]

/** Die Verwaltungsseite zu einer Adresse, auch für alles unterhalb davon. */
function adminPageOf(path: string): AdminPage | undefined {
  const [area, page] = pathSegments(path)
  return ADMIN_PAGES.find(entry => entry.path === `/${area}/${page}`)
}

/** Verwaltungsseiten, die jemand öffnen darf. */
export function adminPagesFor(user: Access | null | undefined) {
  return ADMIN_PAGES.filter(page => can(user, page.permission))
}

/**
 * Darf jemand die Adresse öffnen? Ohne `user`: Gast. Außerhalb der Verwaltung immer `true`, den
 * Login verlangt die Middleware. Jeder Endpunkt prüft das Recht zusätzlich selbst.
 */
export function canOpenPath(path: string, user: Access | null | undefined): boolean {
  if (pathSegments(path)[0] !== 'admin') return true
  const page = adminPageOf(path)
  return page ? can(user, page.permission) : adminPagesFor(user).length > 0
}
