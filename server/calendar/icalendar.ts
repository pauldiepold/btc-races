import { addDaysToIsoDate } from '~~/shared/utils/notification/reminder-dates'

/** Schreibt Termine als iCalendar (RFC 5545). Kennt weder Events noch Datenbank. */

/** Mit Uhrzeit, oder ganztägig vom ersten bis zum letzten Kalendertag („2026-05-16“). */
export type CalendarTime = { start: Date, end: Date } | { firstDay: string, lastDay: string }

export interface CalendarEntry {
  /** Bleibt über alle Änderungen gleich, daran erkennt die Kalender-App den Termin wieder. */
  uid: string
  title: string
  time: CalendarTime
  location: string | null
  description: string
  /** Belegt die Zeit als „beschäftigt“, sonst „frei“. */
  busy: boolean
  changedAt: Date
}

const MAX_LINE_BYTES = 75
const encoder = new TextEncoder()

/** Komma, Semikolon, Backslash und Zeilenumbruch haben im Format eine eigene Bedeutung, Steuerzeichen sind verboten. */
function escapeText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
    .replace(/[\\;,]/g, '\\$&')
    .replaceAll('\n', '\\n')
}

/** Bricht lange Zeilen um. Fortsetzungen beginnen mit einem Leerzeichen, das mitzählt. */
function foldLine(line: string): string {
  let folded = ''
  let bytes = 0
  // Zeichen für Zeichen, nicht Byte für Byte: Ein Umlaut oder Emoji bleibt ganz.
  for (const char of line) {
    const size = encoder.encode(char).length
    if (bytes + size > MAX_LINE_BYTES) {
      folded += '\r\n '
      bytes = 1
    }
    folded += char
    bytes += size
  }
  return folded
}

/** „20260701T163000Z“ */
function utcStamp(at: Date): string {
  return `${at.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`
}

function timeLines(time: CalendarTime): string[] {
  if ('start' in time) return [`DTSTART:${utcStamp(time.start)}`, `DTEND:${utcStamp(time.end)}`]
  const compact = (day: string) => day.replaceAll('-', '')
  // Das Ende zählt nicht mehr dazu, es ist der Tag danach.
  return [`DTSTART;VALUE=DATE:${compact(time.firstDay)}`, `DTEND;VALUE=DATE:${compact(addDaysToIsoDate(time.lastDay, 1))}`]
}

function entryLines(entry: CalendarEntry): string[] {
  return [
    'BEGIN:VEVENT',
    `UID:${entry.uid}`,
    `DTSTAMP:${utcStamp(entry.changedAt)}`,
    ...timeLines(entry.time),
    `SUMMARY:${escapeText(entry.title)}`,
    ...(entry.location ? [`LOCATION:${escapeText(entry.location)}`] : []),
    `DESCRIPTION:${escapeText(entry.description)}`,
    `TRANSP:${entry.busy ? 'OPAQUE' : 'TRANSPARENT'}`,
    'END:VEVENT',
  ]
}

export function toICalendar(name: string, entries: CalendarEntry[]): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Berlin Track Club//Kalender-Abo//DE',
    `X-WR-CALNAME:${escapeText(name)}`,
    ...entries.flatMap(entryLines),
    'END:VCALENDAR',
  ].map(line => `${foldLine(line)}\r\n`).join('')
}
