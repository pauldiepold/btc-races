/** Feste Orte (GLOSSARY.md): Namensvergleich, Ziel in Google Maps und Prüfung der Eingaben. */

import type { EventLocationDetails, FixedLocation, FixedLocationInput } from '../../types/locations'
import { completeLink } from '../event/event-form'
import { eventTypeCapabilities } from '../event/event-types/capabilities'
import type { EventType } from '../registration/registration'

/**
 * Woran ein Ort erkannt wird: Leerzeichen am Rand sowie Groß- und Kleinschreibung zählen nicht.
 * Leer, wenn es keinen Ort gibt.
 */
export function locationKey(name: string | null | undefined): string {
  return name?.trim().toLowerCase() ?? ''
}

export type LocatedEvent = { type: EventType, location: string | null }

/** Findet zu Events den passenden festen Ort. `null` ohne passenden und immer bei Orten aus LADV. */
export function fixedLocationLookup<T extends Pick<FixedLocation, 'name'>>(locations: T[]): (event: LocatedEvent) => T | null {
  const byKey = new Map(locations.map(location => [locationKey(location.name), location]))
  return ({ type, location }) => eventTypeCapabilities[type].source === 'manual'
    ? byKey.get(locationKey(location)) ?? null
    : null
}

/** Die Angaben des festen Orts, wie sie an einem Event stehen. */
export function eventLocationDetails(location: Pick<FixedLocation, 'address' | 'mapsUrl'> | null): EventLocationDetails {
  return { locationAddress: location?.address ?? null, locationMapsUrl: location?.mapsUrl ?? null }
}

const mapsSearch = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`

/** Wohin ein Tipp auf den Ort führt: hinterlegter Link, sonst Suche nach der Adresse, sonst nach dem Namen. */
export function mapsTarget({ name, address, mapsUrl }: {
  name: string | null | undefined
  address?: string | null
  mapsUrl?: string | null
}): string | undefined {
  if (!name?.trim()) return undefined
  return mapsUrl || mapsSearch(address || name)
}

/** `google.com` und die Adressen für den deutschsprachigen Raum. */
const GOOGLE_HOST = /^(www\.)?google\.(com|de|at|ch)$/
const GOOGLE_MAPS_HOST = /^(maps\.google\.(com|de|at|ch)|maps\.app\.goo\.gl)$/

/** Nur `https`, auch die kurzen Links aus „Teilen“. Geprüft wird die Adresse, abgerufen wird sie nicht. */
export function isGoogleMapsLink(link: string): boolean {
  let url: URL
  try {
    url = new URL(link)
  }
  catch {
    return false
  }
  if (url.protocol !== 'https:' || url.username || url.port) return false
  if (GOOGLE_MAPS_HOST.test(url.hostname)) return true
  return (GOOGLE_HOST.test(url.hostname) || url.hostname === 'goo.gl') && /^\/maps(\/|$)/.test(url.pathname)
}

/** Name und Adresse in einer Zeile, für Kalender-Apps. */
export function locationLine(name: string | null, address: string | null | undefined): string | null {
  return [name?.trim(), address].filter(Boolean).join(', ') || null
}

/** Feste Orte, die im Namen oder in der Adresse den Text enthalten, in unveränderter Reihenfolge. */
export function matchingLocations<T extends Pick<FixedLocation, 'name' | 'address'>>(locations: T[], text: string): T[] {
  const search = locationKey(text)
  return locations.filter(({ name, address }) => locationKey(name).includes(search) || locationKey(address).includes(search))
}

export type LocationFormValues = { name: string, address: string, mapsUrl: string }

/** Was das Formular sendet. Ein Link ohne `https://` am Anfang wird ergänzt. */
export function locationInput({ name, address, mapsUrl }: LocationFormValues): FixedLocationInput {
  return {
    name: name.trim(),
    address: address.trim() || null,
    mapsUrl: completeLink(mapsUrl) ?? (mapsUrl.trim() || null),
  }
}

/** Nur das Geänderte: Hat inzwischen jemand anderes den Ort umbenannt, bleibt das bestehen. */
export function locationChanges(saved: FixedLocationInput, values: LocationFormValues): Partial<FixedLocationInput> {
  const input = locationInput(values)
  return {
    ...(input.name !== saved.name && { name: input.name }),
    ...(input.address !== saved.address && { address: input.address }),
    ...(input.mapsUrl !== saved.mapsUrl && { mapsUrl: input.mapsUrl }),
  }
}

export const FOREIGN_LINK_MESSAGE = 'Das ist kein Link von Google Maps.'

/** Was am Link nicht stimmt, `null` ohne Link oder wenn er passt. */
export function locationLinkProblem(link: string): string | null {
  const { mapsUrl } = locationInput({ name: '', address: '', mapsUrl: link })
  return !mapsUrl || isGoogleMapsLink(mapsUrl) ? null : FOREIGN_LINK_MESSAGE
}
