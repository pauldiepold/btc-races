import type { EventDetail, EventPublicDetail, EventResponse } from '../../types/events'
import { dayRangeLabel } from '../calendar-day'
import type { EventDays } from './event-days'
import { eventTypeCapabilities } from './event-types/capabilities'
import { getEventTypeLabel } from '../registration/registration'

const OG_EXCERPT_MAX = 160

export function formatEventDate(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null
  const d = new Date(`${isoDate}T12:00:00`)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** „Sa, 16. Mai 2026“ für ein Kalenderdatum (YYYY-MM-DD) oder einen Zeitpunkt, in Berliner Zeit. */
export function formatEventDay(value: Date | string | null | undefined): string | null {
  if (!value) return null
  const isCalendarDate = typeof value === 'string' && value.length === 10
  const d = new Date(isCalendarDate ? `${value}T12:00:00Z` : value)
  if (Number.isNaN(d.getTime())) return null
  return d
    .toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' })
    .replace('.,', ',')
}

/** Zeitraum eines mehrtägigen Events mit Jahr: „1.–5. Mai 2026“. `null` beim eintägigen und ohne Datum. */
export function formatEventPeriod({ date, endDate }: EventDays): string | null {
  return date && endDate ? dayRangeLabel(date, endDate, { year: true }) : null
}

/** Zeitraum hinter dem Namen eines mehrtägigen Events: „ (1.–5. Mai 2026)“. Leer beim eintägigen. */
export function eventPeriodSuffix(eventPeriod: string | undefined): string {
  return eventPeriod ? ` (${eventPeriod})` : ''
}

/** Tag oder Zeitraum für Nachrichten und Vorschautexte: „16.05.2026“, „1.–5. Mai 2026“. */
export function formatEventDays(event: EventDays): string | null {
  return formatEventPeriod(event) ?? formatEventDate(event.date)
}

/** „1 Std. 30 Min.“ */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const min = minutes % 60
  return [h && `${h} Std.`, min && `${min} Min.`].filter(Boolean).join(' ')
}

function endTime(startTime: string, duration: number): string {
  const [h, m] = startTime.split(':').map(Number)
  const total = h! * 60 + m! + duration
  return [Math.floor(total / 60) % 24, total % 60].map(n => String(n).padStart(2, '0')).join(':')
}

/** „17:30 Uhr“, mit bekannter Dauer „17:30–19:05 Uhr“. */
export function formatEventTime(startTime: string, duration: number | null): string {
  return `${startTime}${duration ? `–${endTime(startTime, duration)}` : ''} Uhr`
}

/** Tag mit Start- und Endzeit; ohne Startzeit steht dort die Dauer, falls bekannt. Mehrtägig nur der Zeitraum. */
export function formatEventSchedule(event: EventDays & {
  startTime: string | null
  duration: number | null
}): string | null {
  const period = formatEventPeriod(event)
  if (period) return period
  const day = formatEventDay(event.date)
  if (!day) return null
  const { startTime, duration } = event
  if (startTime) return `${day}, ${formatEventTime(startTime, duration)}`
  return duration ? `${day}, Dauer ${formatDuration(duration)}` : day
}

function excerptForOg(description: string | null | undefined): string | null {
  if (!description) return null
  const oneLine = description.replace(/\s+/g, ' ').trim()
  if (!oneLine) return null
  if (oneLine.length <= OG_EXCERPT_MAX) return oneLine
  return `${oneLine.slice(0, OG_EXCERPT_MAX - 1)}…`
}

export function isEventPublicDetail(e: EventResponse): e is EventPublicDetail {
  return 'registrationCounts' in e
}

/** Das ganze Event, wie es Mitglieder sehen. */
export function isEventDetail(e: EventResponse): e is EventDetail {
  return 'registrations' in e
}

/** Der Ort, soweit ihn die Link-Vorschau zeigen darf. Ohne Eintrag, wo er intern bleibt. */
export function publicLocation({ type, location }: Pick<EventResponse, 'type' | 'location'>): { location?: string | null } {
  return eventTypeCapabilities[type].isLocationPublic ? { location: location ?? null } : {}
}

export function generateEventOgDescription(event: EventResponse | undefined): string {
  if (!event) return 'Wettkampf – Berlin Track Club'

  const parts: string[] = []

  const dateStr = formatEventDays(event)
  if (dateStr) parts.push(dateStr)

  const { location } = publicLocation(event)
  if (location) parts.push(location)

  const excerpt = 'description' in event ? excerptForOg(event.description) : null
  if (excerpt) parts.push(excerpt)

  if (parts.length > 0) return parts.join(' · ')

  const name = event.name?.trim()
  if (name) return name

  return `${getEventTypeLabel(event.type)} – Berlin Track Club`
}
