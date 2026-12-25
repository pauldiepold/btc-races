/** Link-Vorschau eines Events (GLOSSARY.md): was Gäste von internen Events erfahren und was im Bild steht. */

import type { Event } from '../types/db'
import type { EventLinkPreview, EventResponse } from '../types/events'
import { atNoon, weekdayLabel } from './calendar-day'
import { eventTypeCapabilities } from './event-types/capabilities'
import { formatEventDate, formatEventPeriod } from './events'
import { eventCategoryLabels } from './registration'

type PreviewSource = Pick<Event, 'type' | 'name' | 'date' | 'endDate' | 'cancelledAt'> & { location?: string | null }

/**
 * Alles, was Gäste von einem internen Event bekommen. Jedes Feld steht hier einzeln: So wird eine neue
 * Spalte am Event nie versehentlich öffentlich.
 */
export function eventLinkPreview(event: PreviewSource, id: string): EventLinkPreview {
  const { type, name, date, endDate, cancelledAt, location } = event
  return {
    id,
    type,
    name,
    date,
    endDate,
    cancelledAt,
    ...(eventTypeCapabilities[type].isLocationPublic && { location: location ?? null }),
  }
}

/** Das interne Event, wie es Gäste bekommen. */
export function isEventLinkPreview(event: EventResponse): event is EventLinkPreview {
  return !('registrations' in event) && !('registrationCounts' in event)
}

/** Texte im Vorschaubild. Was fehlt, hat keinen Eintrag. */
export type EventPreviewImage = {
  /** Event-Art oder „Abgesagt“ */
  label: string
  cancelled: boolean
  name: string
  day?: string
  place?: string
}

export function eventPreviewImage(event: PreviewSource): EventPreviewImage {
  const { category, isLocationPublic } = eventTypeCapabilities[event.type]
  const cancelled = !!event.cancelledAt
  const day = previewDay(event)
  const place = isLocationPublic && event.location?.trim()
  return {
    label: cancelled ? 'Abgesagt' : eventCategoryLabels[category],
    cancelled,
    name: event.name,
    ...(day && { day }),
    ...(place && { place }),
  }
}

/** „So, 24.01.2027“, mehrtägig der Zeitraum. */
function previewDay(event: PreviewSource): string | null {
  const period = formatEventPeriod(event)
  if (period) return period
  const date = formatEventDate(event.date)
  return date && `${weekdayLabel(atNoon(event.date!))}, ${date}`
}
