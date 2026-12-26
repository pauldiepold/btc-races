import type { Event } from '../../types/db'
import type { EventLadvData, LadvAusschreibung, NormalizedLadvData } from '../../types/ladv'
import { ladvFieldList, type LadvProtectedColumn, type LadvValues } from './ladv-fields'
import { isRunningDiscipline } from './ladv-labels'

/** Je abweichendem Feld der Wert aus LADV. */
export type LadvDiff = Partial<Pick<LadvValues, LadvProtectedColumn>>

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

/** Straße und Gelände: Läufe (`S…`, auch Cross, Trail und Berglauf), Gehen (`GS…`), Rollstuhl (`BS…`), Marathonstaffel. */
const OFF_TRACK_DISCIPLINE = /^(S|GS|BS|XMARS)/

/**
 * Untergrund einer Ausschreibung. Es entscheiden die Disziplinen: Die Kategorie `bahn` setzen viele
 * Veranstalter nicht. Eine einzige Disziplin abseits der Bahn genügt für Straße. „Trail“ kommt nie
 * heraus, das setzt der Coach von Hand, auch bei Cross.
 */
export function ladvRaceType({ wettbewerbe, kategorien }: LadvAusschreibung): 'track' | 'road' {
  const isTrack = wettbewerbe?.length
    ? !wettbewerbe.some(w => OFF_TRACK_DISCIPLINE.test(w.disziplinNew))
    : kategorien.includes('bahn') || kategorien.includes('halle')
  return isTrack ? 'track' : 'road'
}

/** Die Eventseite zeigt nur Läufe. Der Untergrund braucht alle Disziplinen und wird deshalb vorher bestimmt. */
export function toEventLadvData(raw: LadvAusschreibung): EventLadvData {
  return {
    ...raw,
    raceType: ladvRaceType(raw),
    wettbewerbe: (raw.wettbewerbe ?? []).filter(w => isRunningDiscipline(w.disziplinNew)),
  }
}

/** `raceType` angeben, wo `wettbewerbe` nicht mehr vollständig ist (`toEventLadvData`). */
export function normalizeLadvData(
  raw: LadvAusschreibung,
  raceType: NormalizedLadvData['race_type'] = ladvRaceType(raw),
): NormalizedLadvData {
  return {
    name: raw.name,
    date: timestampToDate(raw.datum),
    start_time: timestampToTime(raw.datum),
    location: [raw.ort.name, raw.sportstaette].filter(Boolean).join(' · '),
    registration_deadline: timestampToDate(raw.meldDatum),
    race_type: raceType,
    is_wrc: (raw.wrc ?? false) ? 1 : 0,
    championship_type: null,
    ladv_data: raw,
  }
}

const trimmed = (value: unknown) => typeof value === 'string' ? value.trim() : value

/**
 * Wo ein Event von LADV abweicht, für die Anzeige. Leer heißt: keine Abweichung. Was der Sync
 * übernimmt, entscheidet `server/events/merge-ladv-sync.ts` mit derselben Zuordnung (`ladvFieldList`).
 */
export function detectLadvDiff(
  event: Pick<Event, LadvProtectedColumn | 'endDate'>,
  ladvData: EventLadvData,
): LadvDiff {
  const normalized = normalizeLadvData(ladvData, ladvData.raceType)
  const diff: Partial<Record<string, unknown>> = {}

  for (const field of ladvFieldList) {
    if (field.mode === 'ladv-always') continue
    if (field.singleDayOnly && event.endDate) continue

    const ladvValue = field.fromLadv(normalized)
    if (field.keepWhenMissing && ladvValue === null) continue

    const eventValue = field.eventValue(event)
    const isSame = field.ignoreOuterSpace
      ? trimmed(eventValue) === trimmed(ladvValue)
      : eventValue === ladvValue
    if (!isSame) diff[field.column] = ladvValue
  }

  return diff as LadvDiff
}
