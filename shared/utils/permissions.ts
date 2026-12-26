/**
 * Wer was darf (Glossar: Coach, Vorstand, Superuser). Einzige Stelle, an der Rollen und Rechte
 * zusammenkommen. Überall sonst fragt der Code mit `can` nach einem Recht, nie nach einer Rolle.
 * Durchgesetzt wird auf dem Server, die Oberfläche blendet damit nur aus.
 */

export const CLUB_ROLES = ['coach', 'board'] as const

export type ClubRole = typeof CLUB_ROLES[number]

export interface Access {
  /** Ohne Rolle: nur Mitglied. */
  roles: ClubRole[]
  /** Hat immer alle Rechte, aber deshalb nicht die Rollen. */
  isSuperuser: boolean
}

/** Rollen je Recht. Leer heißt: nur Superuser. */
const PERMISSIONS = {
  /** Andere anmelden, ihre Anmeldungen ändern, LADV-Stand und LADV-Todos */
  'registrations.manage': ['coach'],
  'events.set-priority': ['coach'],
  /** Bearbeiten, absagen und reaktivieren, auch wenn jemand anders das Event angelegt hat */
  'events.edit-any': ['coach', 'board'],
  /** Ändern, ohne die Angemeldeten zu benachrichtigen */
  'events.edit-silently': [],
  'events.delete': [],
  /** Ankündigungen schreiben und fremde bearbeiten */
  'announcements.write': ['board'],
  /** Fremde Beiträge und Kommentare löschen */
  'threads.moderate': ['board'],
  'comments.pin': ['coach', 'board'],
  'locations.manage': ['coach', 'board'],
  /** Mitgliederliste der Verwaltung */
  'members.view': ['board'],
  'members.assign-roles': [],
  'members.override-emergency-brake': [],
  /** Campai-Sync, LADV-Sync und Profilbilder */
  'system.sync': ['coach', 'board'],
  /** Test-Push, fehlende Event-Threads, Testdaten */
  'system.maintain': [],
  /** Versand ansehen und erneut senden */
  'notifications.manage': [],
} as const satisfies Record<string, readonly ClubRole[]>

export type Permission = keyof typeof PERMISSIONS

/** Ohne `user`: Gast. */
export function can(user: Access | null | undefined, permission: Permission): boolean {
  if (!user) return false
  const allowed: readonly ClubRole[] = PERMISSIONS[permission]
  return user.isSuperuser || user.roles.some(role => allowed.includes(role))
}

export const ROLE_LABELS: Record<ClubRole, string> = { coach: 'Coach', board: 'Vorstand' }

/** „Vorstand · Coach“, `null` ohne Rollen. */
export function rolesLabel(roles: readonly ClubRole[]): string | null {
  return (['board', 'coach'] as const).filter(role => roles.includes(role)).map(role => ROLE_LABELS[role]).join(' · ') || null
}

/** Etikett am Namen. Superuser heißen für alle „Admin“. `null` für Mitglieder ohne Rolle. */
export function roleLabel({ roles, isSuperuser }: Access): string | null {
  return isSuperuser ? 'Admin' : rolesLabel(roles)
}
