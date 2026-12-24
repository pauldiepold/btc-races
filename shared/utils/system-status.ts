import type { PendingAvatar, SyncLadvEventsResult, SyncMembersResult, SystemStatus } from '../types/system'
import type { AvatarRun } from './avatar-run'
import { daysSince, shortDayMonthLabel, timeLabel, withYear } from './calendar-day'
import { berlinDay } from './deadlines'
import { memberCountLabel } from './member-list'
import { personName } from './person-name'

/** Texte der Seite „System“. */

/** Ergebnis unter einer Zeile. `warning`: Es ist etwas zu entscheiden. */
export interface ActionLine {
  kind: 'success' | 'warning' | 'error'
  text: string
}

const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

const joined = (...parts: (string | false)[]) => parts.filter(Boolean).join(' · ')

/** „Zuletzt heute, 06:12 · läuft jede Nacht“. Von selbst laufen die Syncs nur auf dem Live-Deployment. */
export function lastSyncLabel(at: string | null, { now, isLive }: { now: Date, isLive: boolean }): string {
  return joined(at ? `Zuletzt ${dayAndTime(new Date(at), now)}` : 'Noch nie gelaufen', isLive && 'läuft jede Nacht')
}

function dayAndTime(at: Date, now: Date): string {
  const days = daysSince(at, now)
  // Auch unter 0: Kurz nach Mitternacht darf `now` noch der Vortag sein.
  const day = days <= 0 ? 'heute' : days === 1 ? 'gestern' : `am ${withYear(shortDayMonthLabel(at), berlinDay(at), now)}`
  return `${day}, ${timeLabel(at)}`
}

/** Wer nach der Notbremse fehlt, steht nicht hier, sondern in `missingMembersLabel`. */
export function memberSyncLines({ status, stats }: SyncMembersResult): ActionLine[] {
  if (status === 'empty') return [{ kind: 'error', text: 'Campai hat keine Mitglieder geliefert. Es wurde nichts geändert.' }]
  return [{
    kind: 'success',
    text: joined(
      `${stats.created} neu`,
      `${stats.updated} aktualisiert`,
      status !== 'braked' && `${stats.deactivated} deaktiviert`,
      stats.skipped > 0 && `${stats.skipped} ohne E-Mail übersprungen`,
    ),
  }]
}

/** Die Notbremse hat gegriffen, im letzten Lauf oder in einem davor. */
export const missingMembersLabel = (count: number) =>
  `${memberCountLabel(count)} ${count === 1 ? 'fehlt' : 'fehlen'} in Campai und ${count === 1 ? 'wurde' : 'wurden'} nicht deaktiviert`

export function ladvSyncLines({ stats: { synced, updated, cancelled, errors } }: SyncLadvEventsResult): ActionLine[] {
  if (!synced && !errors) return [{ kind: 'success', text: 'Keine kommenden Wettkämpfe aus LADV' }]
  const lines: ActionLine[] = []
  if (synced) lines.push({ kind: 'success', text: `${synced} synchronisiert · ${updated} aktualisiert · ${cancelled} abgesagt` })
  if (errors) lines.push({ kind: 'error', text: `${counted(errors, 'Wettkampf', 'Wettkämpfe')} nicht synchronisiert` })
  return lines
}

/** Nur 502 trägt eine Meldung für die Oberfläche (Campai oder LADV antwortet nicht), alles andere ist technisch. */
export function syncErrorMessage(err: unknown): string {
  const { statusCode, data } = (err ?? {}) as { statusCode?: number, data?: { message?: string } }
  return (statusCode === 502 && data?.message) || 'Das hat nicht geklappt. Prüfe deine Verbindung und versuche es noch einmal.'
}

/** „17 geladen · 2 fehlen · 1 veraltet“ */
export function avatarCountsLabel({ loaded, missing, outdated, withoutImage }: Record<'loaded' | 'missing' | 'outdated' | 'withoutImage', number>): string {
  return joined(
    `${loaded} geladen`,
    missing > 0 && counted(missing, 'fehlt', 'fehlen'),
    outdated > 0 && `${outdated} veraltet`,
    withoutImage > 0 && `${withoutImage} ohne Bild`,
  )
}

/** So viele Namen je Grund. Ist Campai nicht erreichbar, scheitern alle. */
const MAX_NAMES = 10

export function avatarRunLines({ loaded, withoutImage, failed }: AvatarRun<PendingAvatar>): ActionLine[] {
  const lines: ActionLine[] = []
  if (loaded.length || withoutImage.length) {
    lines.push({
      kind: 'success',
      text: joined(`${loaded.length} geladen`, withoutImage.length > 0 && `${withoutImage.length} ohne Bild`),
    })
  }
  for (const reason of new Set(failed.map(failure => failure.reason))) {
    const names = failed.filter(failure => failure.reason === reason).map(({ person }) => personName(person))
    const more = names.length - MAX_NAMES
    lines.push({
      kind: 'error',
      text: `${reason}: ${names.slice(0, MAX_NAMES).join(', ')}${more > 0 ? ` und ${more} weitere` : ''}`,
    })
  }
  return lines
}

type PushReach = NonNullable<SystemStatus['superuser']>['push']

/** „11 Mitglieder auf 13 Geräten“ */
export const pushReachLabel = ({ members, devices }: PushReach) =>
  `${memberCountLabel(members)} auf ${counted(devices, 'Gerät', 'Geräten')}`

export const testPushQuestion = ({ members, devices }: PushReach) =>
  `${memberCountLabel(members)} ${members === 1 ? 'bekommt' : 'bekommen'} sofort eine Test-Benachrichtigung auf ${counted(devices, 'Gerät', 'Geräten')}.`

/** Zählung von `sendPushToAll`. */
export interface TestPushStats {
  subscriptions: number
  sent: number
  expired: number
  failed: number
}

export function testPushResultLabel({ subscriptions, sent, expired, failed }: TestPushStats): string {
  return joined(
    `An ${sent} von ${counted(subscriptions, 'Gerät', 'Geräten')} verschickt`,
    expired > 0 && `${expired} abgelaufen`,
    failed > 0 && `${failed} fehlgeschlagen`,
  )
}

export const eventsWithoutThreadLabel = (count: number) =>
  count ? `${counted(count, 'Event hat', 'Events haben')} noch keinen Kommentarbereich` : 'Alle Events haben einen Kommentarbereich'

export const createdThreadsLabel = (count: number) => `${counted(count, 'Kommentarbereich', 'Kommentarbereiche')} angelegt`
