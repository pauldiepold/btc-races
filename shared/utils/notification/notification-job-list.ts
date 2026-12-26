import type { NotificationJobListItem, NotificationSummary, NotificationType, RetiredNotificationType, StoredNotificationType } from '../../types/notifications'
import { daysSince, shortDayMonthLabel, weekdayLabel, withYear } from '../calendar-day'
import { counted } from '../counted'
import { berlinDay } from '../event/deadlines'

/** Texte der Seite „Versand“ und ihrer Zeile im Profil. */

/** Arten in Alltagssprache, in der Reihenfolge des Filters. */
const NOTIFICATION_TYPE_LABELS: Readonly<Record<NotificationType, string>> = {
  new_competition: 'Neuer Wettkampf',
  new_training: 'Neues Training',
  new_social: 'Neues Social',
  weekly_overview: 'Wochenübersicht',
  event_changed: 'Event geändert',
  event_canceled: 'Event abgesagt',
  event_uncanceled: 'Event findet doch statt',
  thread_announcement: 'Ankündigung',
  thread_new_comment: 'Neuer Kommentar',
  admin_registered_member: 'Anmeldung durch Coach',
  admin_changed_member_registration: 'Änderung durch Coach',
  ladv_registered: 'In LADV gemeldet',
  ladv_canceled: 'In LADV abgemeldet',
  reminder_event: 'Erinnerung ans Event',
  reminder_deadline_athlete: 'Meldeschluss, an Mitglieder',
  daily_ladv_todos: 'Tägliche LADV-Todos',
  urgent_ladv_todo: 'Eiliges LADV-Todo',
}

/** Entfallene Arten, getrennt von den aktiven. Nur für alte Versände. */
export const RETIRED_NOTIFICATION_TYPE_LABELS: Readonly<Record<RetiredNotificationType, string>> = {
  registration_confirmation: 'Anmeldebestätigung',
  new_event: 'Neues Event',
  reminder_deadline_admin: 'Meldeschluss, an Coaches',
  admin_late_registration: 'Späte Anmeldung',
  athlete_changed_after_ladv: 'Disziplinen geändert',
  athlete_canceled_after_ladv: 'Abmeldung nach LADV',
}

export const RETIRED_NOTIFICATION_TYPES = Object.keys(RETIRED_NOTIFICATION_TYPE_LABELS) as RetiredNotificationType[]

/** Alles, was in der Liste stehen kann, entfallene Arten zuletzt. */
export const STORED_NOTIFICATION_TYPE_LABELS: Readonly<Record<StoredNotificationType, string>> = {
  ...NOTIFICATION_TYPE_LABELS,
  ...RETIRED_NOTIFICATION_TYPE_LABELS,
}

export function isRetiredNotificationType(type: StoredNotificationType): type is RetiredNotificationType {
  return (RETIRED_NOTIFICATION_TYPES as readonly StoredNotificationType[]).includes(type)
}

export interface NotificationJobDay<T> {
  /** Kalendertag in Berlin, etwa „2026-12-21“ */
  day: string
  /** „Heute“, „Gestern“, „Mo, 21. Dez.“ */
  label: string
  jobs: T[]
}

/** Ein Abschnitt je Tag (Berliner Zeit), in der Reihenfolge der Liste. */
export function groupNotificationJobs<T extends Pick<NotificationJobListItem, 'createdAt'>>(jobs: readonly T[], now: Date): NotificationJobDay<T>[] {
  const days = new Map<string, NotificationJobDay<T>>()
  for (const job of jobs) {
    const at = new Date(job.createdAt)
    const day = berlinDay(at)
    const group = days.get(day)
    if (group) group.jobs.push(job)
    else days.set(day, { day, label: dayLabel(at, now), jobs: [job] })
  }
  return [...days.values()]
}

function dayLabel(at: Date, now: Date): string {
  const days = daysSince(at, now)
  // Auch unter 0: Kurz nach Mitternacht darf `now` noch der Vortag sein.
  if (days <= 0) return 'Heute'
  if (days === 1) return 'Gestern'
  return withYear(`${weekdayLabel(at)}, ${shortDayMonthLabel(at)}`, berlinDay(at), now)
}

/** „Bahntraining · an 12“. Die Zahl fehlt, solange die Empfänger nicht feststehen. */
export function notificationJobDetails({ subject, status, recipientCount }: NotificationJobListItem): string {
  const people = recipientCount || status === 'done' ? `an ${recipientCount}` : null
  return [subject, people].filter(Boolean).join(' · ')
}

export interface NotificationJobStateLabel {
  kind: 'waiting' | 'failed'
  text: string
}

/** Was vom Normalfall abweicht. Ist alles raus, nichts. */
export function notificationJobStates({ status, deliveryCount, failedCount }: NotificationJobListItem): NotificationJobStateLabel[] {
  const states: NotificationJobStateLabel[] = []
  if (status === 'pending' || status === 'processing') states.push({ kind: 'waiting', text: 'Wartet auf den Versand' })
  if (failedCount) states.push({ kind: 'failed', text: `${failedCount} von ${deliveryCount} fehlgeschlagen` })
  else if (status === 'failed') states.push({ kind: 'failed', text: 'Nicht verschickt' })
  return states
}

/** Hinweis über der Liste. Die Queue läuft auf dem Live-Deployment jede Minute, auf Preview jede Stunde (`cron-worker/wrangler.toml`). */
export function waitingJobsHint(count: number, isLive: boolean): { title: string, description: string } {
  return {
    title: count === 1 ? '1 Nachricht wartet' : `${count} Nachrichten warten`,
    description: `${count === 1 ? 'Geht' : 'Gehen'} in höchstens einer ${isLive ? 'Minute' : 'Stunde'} raus`,
  }
}

/** Zeile im Profil: „4 E-Mails fehlgeschlagen“, `null` ohne Fehler. */
export function notificationFailuresLabel({ email, push, unsent }: NotificationSummary['recentFailures']): string | null {
  const channels = [email && counted(email, 'E-Mail', 'E-Mails'), push && `${push} Push`].filter(Boolean).join(' und ')
  return [
    channels && `${channels} fehlgeschlagen`,
    unsent && `${counted(unsent, 'Nachricht', 'Nachrichten')} nicht verschickt`,
  ].filter(Boolean).join(', ') || null
}
