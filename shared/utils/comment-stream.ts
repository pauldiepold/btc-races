import type { Commitment } from '../types/events'
import { quoteComment, type CommentQuote } from './comment-quote'
import { isEmojiComment } from './emoji-comment'

/**
 * Strom-Aufbau für die Kommentar-Darstellung (Chat-Layout).
 *
 * Reine Funktion: aufsteigende Kommentare und Zusagen → geordnete Liste aus
 * Tages-Trennern, Zusage-Zeilen und Kommentar-Einträgen mit Darstellungs-Flags.
 * Eine „Folge" (rein darstellerisch) sind direkt aufeinanderfolgende Kommentare
 * derselben Person ohne Tageswechsel, ohne Zusage dazwischen und mit höchstens
 * 5 Minuten Abstand zum jeweils vorigen.
 *
 * Alle Datums-/Zeitformate laufen über `Intl` mit fester Zeitzone
 * Europe/Berlin — SSR (UTC) und Client rendern dadurch identisch.
 */

const TIME_ZONE = 'Europe/Berlin'
const GROUP_GAP_MS = 5 * 60 * 1000

/** Minimale Kommentar-Form, die der Strom-Aufbau braucht (`CommentWithAuthor` passt). */
export type StreamComment = {
  id: number
  userId: number | null
  authorName: string | null
  body: string
  /** Kommentar, auf den dieser antwortet. */
  replyToId: number | null
  createdAt: Date | string
  editedAt: Date | string | null
  pinnedAt: Date | string | null
  deletedAt: Date | string | null
}

export type StreamDay = { type: 'day', key: string, label: string }

export type StreamEntry<T extends StreamComment = StreamComment> = {
  type: 'comment'
  comment: T
  own: boolean
  /** Erster einer Folge: Die Kopfzeile steht darüber. */
  startsGroup: boolean
  /** Uhrzeit für die Kopfzeile, z. B. „09:41 · bearbeitet“; `null` ohne Kopfzeile. */
  timeLabel: string | null
  /** „bearbeitet“ gehört unter die Blase, weil die Kopfzeile zu einem früheren Kommentar gehört. */
  editedBelow: boolean
  pinned: boolean
  /** Zitat über dem Text einer Antwort. */
  quote: CommentQuote | null
  /** Nur Emojis: groß und ohne Blase. Angeheftet oder mit Zitat behält der Kommentar sie, sonst fehlten Farbe und Halt. */
  largeEmoji: boolean
}

export type StreamCommitment = Commitment

/** Zusagen eines Tages ohne Kommentar dazwischen, älteste zuerst. */
export type StreamCommitments = {
  type: 'commitments'
  /** Hängt an der Stelle, nicht an den Personen: Die Zeile bleibt dieselbe, wenn jemand dazukommt oder zurückzieht. */
  key: string
  people: StreamCommitment[]
}

export type StreamItem<T extends StreamComment = StreamComment> = StreamDay | StreamCommitments | StreamEntry<T>

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const timeFormat = new Intl.DateTimeFormat('de-DE', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const dateParts = new Intl.DateTimeFormat('de-DE', {
  timeZone: TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

function toDate(d: Date | string): Date {
  return d instanceof Date ? d : new Date(d)
}

/** Kalendertag in Berliner Zeit als `YYYY-MM-DD`. */
function dayKey(d: Date): string {
  return dayKeyFormat.format(d)
}

function previousDayKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10)
}

function formatTime(d: Date): string {
  return timeFormat.format(d)
}

/** „Mo, 15. Dez" (bei anderem Jahr mit Jahr). */
function weekdayDateLabel(d: Date, now: Date): string {
  const key = dayKey(d)
  const nowKey = dayKey(now)
  const parts = Object.fromEntries(
    dateParts.formatToParts(d).map(p => [p.type, p.value.replace(/\.$/, '')]),
  ) as Record<string, string>
  const base = `${parts.weekday}, ${parts.day}. ${parts.month}`
  return key.slice(0, 4) === nowKey.slice(0, 4) ? base : `${base} ${parts.year}`
}

/** „Heute" / „Gestern" / „Mo, 15. Dez" (bei anderem Jahr mit Jahr). */
function dayLabel(d: Date, now: Date): string {
  const key = dayKey(d)
  const nowKey = dayKey(now)
  if (key === nowKey) return 'Heute'
  if (key === previousDayKey(nowKey)) return 'Gestern'
  return weekdayDateLabel(d, now)
}

/** Kopfzeile des Aktions-Sheets: Uhrzeit, bei nicht heute mit Wochentag-Datum davor (auch gestern). */
export function sheetTimeLabel(createdAt: Date | string, now: Date): string {
  const d = toDate(createdAt)
  const time = formatTime(d)
  return dayKey(d) === dayKey(now) ? time : `${weekdayDateLabel(d, now)} · ${time}`
}

/** Zeitpunkt eines Beitrags: „Heute · 09:41“, „Mo, 4. Mai · 18:20“. */
export function postTimeLabel(createdAt: Date | string, now: Date): string {
  const d = toDate(createdAt)
  return `${dayLabel(d, now)} · ${formatTime(d)}`
}

function sameGroup(prev: StreamComment, cur: StreamComment): boolean {
  if (prev.userId === null || prev.userId !== cur.userId) return false
  const a = toDate(prev.createdAt)
  const b = toDate(cur.createdAt)
  if (dayKey(a) !== dayKey(b)) return false
  return b.getTime() - a.getTime() <= GROUP_GAP_MS
}

/** `comments` und `commitments` (nur bei Events) jeweils aufsteigend. Bei gleicher Zeit steht die Zusage zuerst. */
export function buildCommentStream<T extends StreamComment>(
  comments: T[],
  currentUserId: number | null,
  now: Date,
  commitments: StreamCommitment[] = [],
): StreamItem<T>[] {
  const items: StreamItem<T>[] = []
  const byId = new Map(comments.map(c => [c.id, c]))
  let lastDayKey: string | null = null
  let nextCommitment = 0

  function startDay(date: Date) {
    const key = dayKey(date)
    if (key === lastDayKey) return
    items.push({ type: 'day', key, label: dayLabel(date, now) })
    lastDayKey = key
  }

  /** Alle noch offenen Zusagen bis zu diesem Zeitpunkt; `previous` ist der Kommentar davor. */
  function addCommitments(until: number, previous: T | undefined) {
    for (; nextCommitment < commitments.length; nextCommitment++) {
      const commitment = commitments[nextCommitment]!
      const committedAt = toDate(commitment.committedAt)
      if (committedAt.getTime() > until) return
      startDay(committedAt)
      const last = items.at(-1)
      if (last?.type === 'commitments') last.people.push(commitment)
      else items.push({ type: 'commitments', key: `${lastDayKey}-${previous?.id ?? 'start'}`, people: [commitment] })
    }
  }

  comments.forEach((comment, i) => {
    const prev = comments[i - 1]
    const created = toDate(comment.createdAt)

    addCommitments(created.getTime(), prev)
    startDay(created)

    const own = currentUserId !== null && comment.userId === currentUserId
    const startsGroup = !prev || items.at(-1)?.type !== 'comment' || !sameGroup(prev, comment)
    const deleted = comment.deletedAt !== null
    const pinned = !deleted && comment.pinnedAt !== null
    const quoted = !deleted && comment.replyToId !== null ? byId.get(comment.replyToId) : undefined
    const edited = !deleted && comment.editedAt !== null

    items.push({
      type: 'comment',
      comment,
      own,
      startsGroup,
      timeLabel: startsGroup ? `${formatTime(created)}${edited ? ' · bearbeitet' : ''}` : null,
      editedBelow: edited && !startsGroup,
      pinned,
      quote: quoted ? quoteComment(quoted, currentUserId) : null,
      largeEmoji: !deleted && !pinned && !quoted && isEmojiComment(comment.body),
    })
  })
  addCommitments(Infinity, comments.at(-1))

  return items
}
