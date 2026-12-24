import { classifyPath, type ReservedSegment } from './route-class'

export type NavTab = 'events' | 'beitraege' | 'anmeldungen' | 'profil'

/** Reservierte Segmente → Tab. Der Tab richtet sich nach dem Inhalt, nicht nach der Herkunft. */
const SEGMENT_TABS: Partial<Record<ReservedSegment, NavTab>> = {
  events: 'events',
  beitraege: 'beitraege',
  anmeldungen: 'anmeldungen',
  profil: 'profil',
  admin: 'profil',
  superuser: 'profil',
  installieren: 'profil',
}

/** Ordnet einen Pfad genau einem Hauptnavigations-Tab zu — oder keinem (Login u. ä.). */
export function activeNavTab(path: string): NavTab | null {
  const route = classifyPath(path)
  if (route.kind === 'home' || route.kind === 'event-detail' || route.kind === 'event-comments') return 'events'
  if (route.kind === 'reserved') return SEGMENT_TABS[route.segment] ?? null
  return null
}
