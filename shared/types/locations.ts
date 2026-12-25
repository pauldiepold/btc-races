/** Fester Ort (GLOSSARY.md). */
export type FixedLocation = {
  id: number
  name: string
  address: string | null
  mapsUrl: string | null
}

/** Was sich an einem festen Ort eingeben lässt. */
export type FixedLocationInput = Omit<FixedLocation, 'id'>

/** Mehrfach von Hand eingetragener Ort, der noch kein fester ist. */
export type LocationSuggestion = {
  name: string
  eventCount: number
}

/** Was der passende feste Ort zu einem Event beiträgt, sonst beides `null`. */
export type EventLocationDetails = {
  locationAddress: string | null
  locationMapsUrl: string | null
}
