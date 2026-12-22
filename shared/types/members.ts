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
