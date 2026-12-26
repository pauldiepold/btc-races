import type { ClubRole } from '../utils/member/permissions'
import type { MemberSyncState } from '../utils/member/member-sync-state'
import type { RegistrationStatus } from '../utils/registration/registration'

/** Aktives Mitglied in der Auswahl „Person anmelden“ (`/api/admin/members`). */
export type AdminMemberListItem = {
  id: number
  firstName: string | null
  lastName: string | null
  email: string
  avatarUrl: string | null
  birthYear: number | null
  gender: 'm' | 'w' | null
  hasLadvStartpass: boolean
}

/** Mitglied in der Verwaltung (`/api/admin/members/overview`). */
export type MemberAdminOverviewItem = {
  id: number
  firstName: string | null
  lastName: string | null
  email: string
  avatarUrl: string | null
  /** Geltende Rollen: von Hand festgelegt oder aus Campai. */
  roles: ClubRole[]
  isSuperuser: boolean
  /** Was Campai ergibt, auch wenn etwas anderes gilt. */
  campaiRoles: ClubRole[]
  /** `null`: Campai entscheidet. */
  rolesOverride: ClubRole[] | null
  membershipStatus: 'active' | 'inactive' | null
  membershipNumber: string | null
  sections: string[] | null
  hasLadvStartpass: boolean
  syncState: MemberSyncState
  lastSyncedAt: string | null
  /** Letzter Login per Link, nicht der letzte Besuch */
  lastLoginAt: string | null
  pushDeviceCount: number
  /** Nur gültige Anmeldungen, auch bei vergangenen Events */
  registrationCount: number
}

/** Anmeldung eines Mitglieds in der Verwaltung (`/api/admin/members/:id/registrations`). */
export type MemberRegistrationItem = {
  eventId: number
  eventSlug: string
  eventName: string
  eventDate: string | null
  status: RegistrationStatus
}
