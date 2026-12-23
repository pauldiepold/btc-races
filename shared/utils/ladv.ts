import type { LadvAusschreibung } from '../types/ladv'

export type LadvDiff = Partial<{
  name: string
  date: string // YYYY-MM-DD (LADV-Wert)
  startTime: string // HH:MM (LADV-Wert)
  location: string // LADV-Wert
  registrationDeadline: string // YYYY-MM-DD (LADV-Wert)
  raceType: 'track' | 'road' | 'trail' // LADV-abgeleiteter Wert aus kategorien
  // championshipType bewusst nicht im Diff — LADV-Daten enthalten diese Info nicht zuverlässig
}>

const berlinFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const berlinTimeFormatter = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function timestampToDate(ms: number): string {
  return berlinFormatter.format(new Date(ms))
}

/**
 * Extrahiert die Berliner Uhrzeit aus einem LADV-Timestamp.
 * Gibt null zurück wenn die Zeit 00:00 ist (LADV-Konvention für "kein Startzeitpunkt").
 */
export function timestampToTime(ms: number): string | null {
  const time = berlinTimeFormatter.format(new Date(ms))
  return time === '00:00' ? null : time
}

/**
 * Nummer der Ausschreibung aus ihrem Link, `null` bei jeder anderen Adresse. `https://` und der
 * Text nach der Nummer dürfen fehlen: https://ladv.de/ausschreibung/detail/42008/Abendsportfest.htm
 */
export function parseLadvLink(link: string): number | null {
  const match = /^(?:https?:\/\/)?(?:www\.)?ladv\.de\/ausschreibung\/detail\/(\d+)(?:[/?#]|$)/i.exec(link.trim())
  return match ? Number(match[1]) : null
}

/** LADV-Seiten für Coaches zu einer Ausschreibung: Athleten melden und Meldeliste. */
export function ladvMeldungLinks(ladvId: number) {
  return {
    entry: `https://ladv.de/meldung/addathlet/${ladvId}`,
    list: `https://ladv.de/meldung/anmeldungen/${ladvId}`,
  }
}

/** LADV liefert Dateien direkt aus, wenn file=true gesetzt ist (statt eingebetteter Box). */
export function ladvAttachmentHref(url: string): string {
  try {
    const u = new URL(url)
    u.searchParams.set('file', 'true')
    return u.toString()
  }
  catch {
    const sep = url.includes('?') ? '&' : '?'
    return `${url}${sep}file=true`
  }
}

/** Leerraum am Rand zählt nicht: Das Formular schneidet ihn ab, „Übernehmen“ bliebe sonst ohne Wirkung. */
function isSameText(a: string, b: string): boolean {
  return a.trim() === b.trim()
}

/**
 * UI-Helper: Vergleicht die gespeicherten normalisierten Felder eines Events mit den rohen LADV-Daten.
 * Gibt ein Objekt zurück, das für jedes abweichende Feld den LADV-Wert enthält.
 * Leeres Objekt = kein Diff.
 *
 * Hinweis: Diese Funktion ist NICHT mehr SSOT für den Sync-Pfad. Sync-Verhalten lebt in
 * `server/events/merge-ladv-sync.ts` (Spalten-Tabelle) und `server/events/apply-ladv-sync.ts`.
 * Hier nur noch verwendet, um in der UI Diffs zwischen Event und LADV-Daten anzuzeigen.
 */
export function detectLadvDiff(
  event: {
    name: string
    date: string | null
    endDate: string | null
    startTime: string | null
    location: string | null
    registrationDeadline: string | null
    raceType: string | null
  },
  ladvData: LadvAusschreibung,
): LadvDiff {
  const diff: LadvDiff = {}

  const ladvName = ladvData.name
  if (!isSameText(event.name, ladvName)) diff.name = ladvName

  const ladvDate = timestampToDate(ladvData.datum)
  if ((event.date?.slice(0, 10) ?? null) !== ladvDate) diff.date = ladvDate

  // Keine Zeit in LADV ist keine Abweichung. Ein mehrtägiges Event hat keine Uhrzeiten.
  const ladvStartTime = timestampToTime(ladvData.datum)
  if (ladvStartTime && !event.endDate && event.startTime !== ladvStartTime) diff.startTime = ladvStartTime

  const ladvLocation = [ladvData.ort.name, ladvData.sportstaette].filter(Boolean).join(' · ')
  if (!isSameText(event.location ?? '', ladvLocation)) diff.location = ladvLocation

  const ladvDeadline = timestampToDate(ladvData.meldDatum)
  if ((event.registrationDeadline?.slice(0, 10) ?? null) !== ladvDeadline) diff.registrationDeadline = ladvDeadline

  const ladvRaceType = ladvData.kategorien.includes('bahn') ? 'track' : 'road'
  if (event.raceType !== ladvRaceType) diff.raceType = ladvRaceType

  return diff
}
