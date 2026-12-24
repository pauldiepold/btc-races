import type { MemberAdminOverviewItem } from '../types/members'
import { shortDateLabel } from './calendar-day'
import { daysUntilDeadline } from './deadlines'

/** Texte der Mitglieder-Liste und des Sheets zur Person. */

const ROLE_LABELS = { member: 'Mitglied', admin: 'Admin', superuser: 'Superuser' } as const

const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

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
  if (member.role !== 'member') details.push({ text: ROLE_LABELS[member.role], kind: 'role' })
  if (member.membershipStatus !== 'active') details.push({ text: 'Inaktiv', kind: 'inactive' })
  if (member.syncState === 'stale') details.push({ text: 'Sync veraltet', kind: 'warning' })
  if (member.syncState === 'never') details.push({ text: 'Nicht in Campai', kind: 'warning' })
  details.push({ text: loginLabel(member.lastLoginAt, now), kind: 'normal' })
  if (member.registrationCount) {
    details.push({ text: counted(member.registrationCount, 'Anmeldung', 'Anmeldungen'), kind: 'normal' })
  }
  return details
}

/** Kalendertage (Berliner Zeit) seit dem letzten Login, heute 0. `null`: noch nie eingeloggt. */
export function daysSinceLogin(lastLoginAt: string | null, now: Date): number | null {
  if (!lastLoginAt) return null
  return -daysUntilDeadline(new Date(lastLoginAt), now)!
}

/** Immer „Login“, nie „zuletzt da“: Gemerkt wird nur der Login per Link. */
function loginLabel(lastLoginAt: string | null, now: Date): string {
  const days = daysSinceLogin(lastLoginAt, now)
  if (lastLoginAt === null || days === null) return 'Noch nie eingeloggt'
  if (days <= 0) return 'Login heute'
  if (days === 1) return 'Login gestern'
  return days < 14 ? `Login vor ${days} Tagen` : `Login am ${shortDateLabel(new Date(lastLoginAt))}`
}

/** „Push auf 2 Geräten“, für Screenreader. */
export const memberPushLabel = (devices: number) => `Push auf ${counted(devices, 'Gerät', 'Geräten')}`

/** Angaben im Sheet zur Person. */
export function memberFacts(member: MemberAdminOverviewItem): { label: string, value: string }[] {
  const { lastLoginAt, lastSyncedAt, pushDeviceCount } = member
  const syncedAt = lastSyncedAt ? shortDateLabel(new Date(lastSyncedAt)) : 'Noch nie'
  return [
    { label: 'Rolle', value: ROLE_LABELS[member.role] },
    ...(member.membershipStatus === 'active' ? [] : [{ label: 'Mitgliedschaft', value: 'Inaktiv' }]),
    { label: 'Letzter Login', value: lastLoginAt ? shortDateLabel(new Date(lastLoginAt)) : 'Noch nie' },
    { label: 'Push', value: pushDeviceCount ? counted(pushDeviceCount, 'Gerät', 'Geräte') : 'Aus' },
    { label: 'Startpass', value: member.hasLadvStartpass ? 'Ja' : 'Nein' },
    { label: 'Sektionen', value: member.sections?.join(', ') || '–' },
    { label: 'Mitglied Nr.', value: member.membershipNumber || '–' },
    { label: 'Letzter Sync', value: lastSyncedAt && member.syncState === 'stale' ? `${syncedAt}, veraltet` : syncedAt },
  ]
}
