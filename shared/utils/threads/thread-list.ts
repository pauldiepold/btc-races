import type { RoomSlug, ThreadLatestComment } from '../../types/threads'
import { atNoon, dayMonthLabel, dayRangeLabel, isOtherYear, shortDayMonthLabel, timeLabel, weekdayLabel, withYear } from '../calendar-day'
import { commentAuthorLabel } from './comment-preview'
import { berlinDay, daysUntilDeadline } from '../event/deadlines'
import type { EventDays } from '../event/event-days'
import { markdownToLine } from '../markdown'
import { getEventTypeLabel, type EventType } from '../registration/registration'
import { isAnnouncementRoom, roomTitle } from './rooms'
import { threadSearchExcerpt, type SearchableThread } from './thread-search'

/** Letzte Aktivität in der Zeile, in Berliner Zeit: „08:15“, „Gestern“, „So“, „28. Apr.“ oder „12. Jan. 2025“. */
export function threadRowTime(at: Date | string, now: Date): string {
  const date = new Date(at)
  const daysAgo = -daysUntilDeadline(date, now)!
  // Auch unter 0: `now` darf älter sein als der neueste Kommentar.
  if (daysAgo <= 0) return timeLabel(date)
  if (daysAgo === 1) return 'Gestern'
  if (daysAgo <= 6) return weekdayLabel(date)
  return withYear(shortDayMonthLabel(date), berlinDay(date), now)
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
  return `${commentAuthorLabel(comment.userId, comment.authorFirstName, ownUserId)}: ${markdownToLine(comment.body)}`
}

/** Woher der Eintrag kommt, ohne Datum: Raum, „Ankündigung“, „Training“ oder „Wettkampf ohne Termin“. Das Datum zeigt das Datumsblatt. */
export function threadRowLabel(
  { roomSlug, event }: { roomSlug: RoomSlug, event: Pick<EventDays, 'date'> & { type: EventType } | null },
): string {
  if (!event) return isAnnouncementRoom(roomSlug) ? 'Ankündigung' : roomTitle(roomSlug)
  // Die allgemeine Bezeichnung für Social ist nur „Event“, hier soll die Art erkennbar sein.
  const label = event.type === 'social' ? 'Social-Event' : getEventTypeLabel(event.type)
  return event.date ? label : `${label} ohne Termin`
}

/** Dasselbe mit Datum, zum Vorlesen: Raum, „Ankündigung“, „Training am 5. Mai“, „Social-Event, 1.–5. Mai“ oder „Wettkampf ohne Termin“. */
export function threadRowOrigin(
  thread: { roomSlug: RoomSlug, event: EventDays & { type: EventType } | null },
  now: Date,
): string {
  const { event } = thread
  const label = threadRowLabel(thread)
  if (!event?.date) return label
  if (event.endDate) {
    const year = [event.date, event.endDate].some(day => isOtherYear(day, now))
    return `${label}, ${dayRangeLabel(event.date, event.endDate, { year })}`
  }
  return `${label} am ${withYear(dayMonthLabel(atNoon(event.date)), event.date, now)}`
}
