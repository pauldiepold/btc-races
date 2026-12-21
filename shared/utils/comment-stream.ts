/**
 * Strom-Aufbau für die Kommentar-Darstellung (Chat-Layout).
 *
 * Reine Funktion: aufsteigende Kommentare → geordnete Liste aus Tages-Trennern
 * und Kommentar-Einträgen mit Darstellungs-Flags. Eine „Folge" (rein
 * darstellerisch) sind direkt aufeinanderfolgende Kommentare derselben Person
 * ohne Tageswechsel und mit höchstens 5 Minuten Abstand zum jeweils vorigen.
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
  showName: boolean
  showAvatar: boolean
  showMeta: boolean
  startsGroup: boolean
  /** z. B. „Angeheftet · 09:41 · bearbeitet"; `null`, wenn `showMeta` false. */
  metaLabel: string | null
}

export type StreamItem<T extends StreamComment = StreamComment> = StreamDay | StreamEntry<T>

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

function sameGroup(prev: StreamComment, cur: StreamComment): boolean {
  if (prev.userId === null || prev.userId !== cur.userId) return false
  const a = toDate(prev.createdAt)
  const b = toDate(cur.createdAt)
  if (dayKey(a) !== dayKey(b)) return false
  return b.getTime() - a.getTime() <= GROUP_GAP_MS
}

/** Button-Label zum Einblenden verborgener Kommentare. */
export function olderCommentsLabel(hiddenCount: number): string {
  return hiddenCount === 1
    ? '1 älteren Kommentar anzeigen'
    : `${hiddenCount} ältere Kommentare anzeigen`
}

/**
 * `windowSize` (optional): nur die letzten N Kommentare (inkl. gelöschter) werden
 * aufgebaut; der Rest zählt in `hiddenCount`. Folgen/Trenner beziehen sich nur
 * auf den sichtbaren Ausschnitt — der erste Eintrag zeigt also Namen und Tag.
 */
export function buildCommentStream<T extends StreamComment>(
  allComments: T[],
  currentUserId: number | null,
  now: Date,
  windowSize?: number,
): { items: StreamItem<T>[], hiddenCount: number } {
  const hiddenCount = windowSize === undefined ? 0 : Math.max(0, allComments.length - windowSize)
  const comments = hiddenCount > 0 ? allComments.slice(hiddenCount) : allComments
  const items: StreamItem<T>[] = []
  let lastDayKey: string | null = null

  comments.forEach((comment, i) => {
    const prev = comments[i - 1]
    const next = comments[i + 1]
    const created = toDate(comment.createdAt)

    const key = dayKey(created)
    if (key !== lastDayKey) {
      items.push({ type: 'day', key, label: dayLabel(created, now) })
      lastDayKey = key
    }

    const own = currentUserId !== null && comment.userId === currentUserId
    const startsGroup = !prev || !sameGroup(prev, comment)
    const endsGroup = !next || !sameGroup(comment, next)
    const deleted = comment.deletedAt !== null
    const pinned = !deleted && comment.pinnedAt !== null
    const edited = !deleted && comment.editedAt !== null
    const showMeta = endsGroup || pinned || edited

    let metaLabel: string | null = null
    if (showMeta) {
      metaLabel = [pinned ? 'Angeheftet' : null, formatTime(created), edited ? 'bearbeitet' : null]
        .filter(Boolean)
        .join(' · ')
    }

    items.push({
      type: 'comment',
      comment,
      own,
      showName: startsGroup && !own,
      showAvatar: endsGroup && !own,
      showMeta,
      startsGroup,
      metaLabel,
    })
  })

  return { items, hiddenCount }
}
