import type { MemberAdminOverviewItem } from '../../types/members'
import { daysSince, shortDateLabel } from '../calendar-day'
import { counted } from '../counted'
import { roleLabel, rolesLabel } from './permissions'

/** Texte der Mitglieder-Liste und des Sheets zur Person. */

export const memberCountLabel = (count: number) => counted(count, 'Mitglied', 'Mitglieder')

/** Hinweis bei der Suche auf Mitglieder, die nur fehlen, weil sie inaktiv sind. */
export const inactiveMatchesLabel = (count: number) =>
  count === 1 ? '1 inaktives Mitglied passt auch' : `${count} inaktive Mitglieder passen auch`

/** Voller Name, ohne einen die E-Mail-Adresse. */
export function memberName({ firstName, lastName, email }: Pick<MemberAdminOverviewItem, 'firstName' | 'lastName' | 'email'>): string {
  return [firstName, lastName].filter(Boolean).join(' ') || email
}

export interface MemberRowDetail {
  text: string
  kind: 'role' | 'inactive' | 'warning' | 'normal'
}

/** Zweite Zeile in der Liste. Der Normalfall (Mitglied, aktiv, Sync aktuell) bekommt kein Etikett. */
export function memberRowDetails(member: MemberAdminOverviewItem, now: Date): MemberRowDetail[] {
  const details: MemberRowDetail[] = []
  const role = roleLabel(member)
  if (role) details.push({ text: role, kind: 'role' })
  if (member.membershipStatus !== 'active') details.push({ text: 'Inaktiv', kind: 'inactive' })
  if (member.syncState === 'stale') details.push({ text: 'Sync veraltet', kind: 'warning' })
  if (member.syncState === 'never') details.push({ text: 'Nicht in Campai', kind: 'warning' })
  details.push({ text: loginLabel(member.lastLoginAt, now), kind: 'normal' })
  if (member.registrationCount) {
    details.push({ text: counted(member.registrationCount, 'Anmeldung', 'Anmeldungen'), kind: 'normal' })
  }
  return details
}

/** Immer „Login“, nie „zuletzt da“: Gemerkt wird nur der Login per Link. */
function loginLabel(lastLoginAt: string | null, now: Date): string {
  if (!lastLoginAt) return 'Noch nie eingeloggt'
  const at = new Date(lastLoginAt)
  const days = daysSince(at, now)
  if (days <= 0) return 'Login heute'
  if (days === 1) return 'Login gestern'
  return days < 14 ? `Login vor ${days} Tagen` : `Login am ${shortDateLabel(at)}`
}

/** „Push auf 2 Geräten“, für Screenreader. */
export const memberPushLabel = (devices: number) => `Push auf ${counted(devices, 'Gerät', 'Geräten')}`

/** „Vorstand · Coach“, mit Zusatz, wenn das nicht aus Campai kommt. */
function roleFact(member: MemberAdminOverviewItem): string {
  const role = roleLabel(member) ?? 'Mitglied'
  return member.rolesOverride ? `${role}, von Hand festgelegt` : role
}

/** „In Campai: Coach“, unter der Auswahl der Rollen. */
export const campaiRolesHint = (member: Pick<MemberAdminOverviewItem, 'campaiRoles'>) =>
  `In Campai: ${rolesLabel(member.campaiRoles) ?? 'keine Rolle'}`

/** Angaben im Sheet zur Person. */
export function memberFacts(member: MemberAdminOverviewItem): { label: string, value: string }[] {
  const { lastLoginAt, lastSyncedAt, pushDeviceCount } = member
  const syncedAt = lastSyncedAt ? shortDateLabel(new Date(lastSyncedAt)) : 'Noch nie'
  return [
    { label: 'Rolle', value: roleFact(member) },
    ...(member.membershipStatus === 'active' ? [] : [{ label: 'Mitgliedsstatus', value: 'Inaktiv' }]),
    { label: 'Letzter Login', value: lastLoginAt ? shortDateLabel(new Date(lastLoginAt)) : 'Noch nie' },
    { label: 'Push', value: pushDeviceCount ? counted(pushDeviceCount, 'Gerät', 'Geräte') : 'Aus' },
    { label: 'Startpass', value: member.hasLadvStartpass ? 'Ja' : 'Nein' },
    { label: 'Sektionen', value: member.sections?.join(', ') || '–' },
    { label: 'Mitglied Nr.', value: member.membershipNumber || '–' },
    { label: 'Letzter Sync', value: lastSyncedAt && member.syncState === 'stale' ? `${syncedAt}, veraltet` : syncedAt },
  ]
}
