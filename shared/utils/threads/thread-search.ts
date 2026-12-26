import { markdownToLine } from '../markdown'

/** Was die Suche von einem Eintrag wissen muss. */
export interface SearchableThread {
  title: string | null
  body: string | null
  /** Bei Event-Threads `null`: Wer das Event angelegt hat, zählt nicht. */
  author: { name: string | null } | null
  event: { name: string } | null
}

/** Suchwörter, die weder in Titel, Eventname noch Autor vorkommen. Nur für sie zählt der Text. */
function wordsLeftForText({ title, author, event }: SearchableThread, search: string): string[] {
  const names = [title, event?.name, author?.name].map(name => name?.toLowerCase())
  return search.toLowerCase().split(/\s+/).filter(word => word && !names.some(name => name?.includes(word)))
}

/** Kommt jedes Suchwort vor, egal wo? Gesucht wird im Text, wie man ihn liest, ohne Markdown. */
export function matchesThreadSearch(thread: SearchableThread, search: string): boolean {
  const words = wordsLeftForText(thread, search)
  if (!words.length) return true
  const text = markdownToLine(thread.body ?? '').toLowerCase()
  return words.every(word => text.includes(word))
}

/** So viele Zeichen stehen höchstens vor der Fundstelle: Am Handy ist sie dann noch in der Zeile. */
const LEAD = 14

/**
 * Fundstelle im Text, etwa „… fällt das Training in der Halle aus“. `null`, wenn kein Suchwort
 * nur im Text steht. Bei mehreren zählt die erste Stelle.
 */
export function threadSearchExcerpt(thread: SearchableThread, search: string): string | null {
  const words = wordsLeftForText(thread, search)
  if (!words.length) return null
  const line = markdownToLine(thread.body ?? '')
  const lowerCased = line.toLowerCase()
  const places = words.map(word => lowerCased.indexOf(word)).filter(place => place >= 0)
  if (!places.length) return null

  const place = Math.min(...places)
  const start = place - LEAD
  if (start <= 0) return line
  // Möglichst mit einem ganzen Wort beginnen. In langen Adressen gibt es keines.
  const space = line.indexOf(' ', start - 1)
  return space >= 0 && space < place ? `… ${line.slice(space + 1)}` : `…${line.slice(start)}`
}
