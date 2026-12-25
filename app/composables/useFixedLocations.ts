import type { FixedLocation } from '~~/shared/types/locations'

/** Fester Schlüssel, damit auch andere Stellen die Liste im Speicher finden. */
export const FIXED_LOCATIONS_KEY = 'fixed-locations'

/** Alle festen Orte, die meistgenutzten zuerst. `staleTitle` siehe `useCachedList`. */
export function useFixedLocations({ staleTitle }: { staleTitle?: string } = {}) {
  const { data: locations, ...list } = useCachedList<FixedLocation[]>({ key: FIXED_LOCATIONS_KEY, url: '/api/locations', staleTitle })
  return { ...list, locations }
}
