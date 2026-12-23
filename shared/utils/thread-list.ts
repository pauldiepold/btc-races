import type { RoomSlug, ThreadLatestComment } from '../types/threads'
import { berlinDay, daysUntilDeadline } from './deadlines'
import { markdownToLine } from './markdown'
import { roomTitle } from './rooms'
import { threadSearchExcerpt, type SearchableThread } from './thread-search'

const TIME_ZONE = 'Europe/Berlin'
const timeFormat = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TIME_ZONE })
const weekdayFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: TIME_ZONE })
const shortDateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', timeZone: TIME_ZONE })
const longDateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: TIME_ZONE })

/** Datum, in anderen Jahren als dem laufenden mit Jahr. `day` ist der Kalendertag, etwa „2026-05-08“. */
function withYear(date: string, day: string, now: Date): string {
  const year = day.slice(0, 4)
  return year === berlinDay(now).slice(0, 4) ? date : `${date} ${year}`
}

/** Letzte Aktivität in der Zeile, in Berliner Zeit: „08:15“, „Gestern“, „So“, „28. Apr.“ oder „12. Jan. 2025“. */
export function threadRowTime(at: Date | string, now: Date): string {
  const date = new Date(at)
  const daysAgo = -daysUntilDeadline(date, now)!
  // Auch unter 0: `now` darf älter sein als der neueste Kommentar.
  if (daysAgo <= 0) return timeFormat.format(date)
  if (daysAgo === 1) return 'Gestern'
  if (daysAgo <= 6) return weekdayFormat.format(date).replace('.', '')
  return withYear(shortDateFormat.format(date), berlinDay(date), now)
}

/**
 * Zeile 2: neuester Kommentar („Robin: …“, eigener „Du: …“), ohne Kommentare der Anfang des Texts.
 * Steht ein Suchwort nur im Text, stattdessen die Fundstelle.
 */
export function threadRowPreview(
  thread: SearchableThread & { latestComment: Pick<ThreadLatestComment, 'body' | 'userId' | 'authorFirstName'> | null },
  ownUserId: number | null,
  search: string,
): string {
  const excerpt = threadSearchExcerpt(thread, search)
  if (excerpt !== null) return excerpt

  const { latestComment: comment } = thread
  if (!comment) return markdownToLine(thread.body ?? '')
  const own = comment.userId !== null && comment.userId === ownUserId
  return `${own ? 'Du' : comment.authorFirstName ?? 'Unbekannt'}: ${markdownToLine(comment.body)}`
}

/** Woher der Eintrag kommt: Raum, „Ankündigung“, „Event am 5. Mai“ oder „Event ohne Termin“. */
export function threadRowOrigin(thread: { roomSlug: RoomSlug, event: { date: string | null } | null }, now: Date): string {
  const { roomSlug, event } = thread
  if (!event) return roomSlug === 'announcements' ? 'Ankündigung' : roomTitle(roomSlug)
  if (!event.date) return 'Event ohne Termin'
  // Mittags in UTC bleibt der Kalendertag in Berlin derselbe.
  const date = longDateFormat.format(new Date(`${event.date.slice(0, 10)}T12:00:00Z`))
  return `Event am ${withYear(date, event.date, now)}`
}
