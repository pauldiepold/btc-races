export type NavTab = 'events' | 'beitraege' | 'anmeldungen' | 'profil'

/** Pfad-Präfixe (Segment-genau) → Tab. Der Tab richtet sich nach dem Inhalt, nicht nach der Herkunft. */
const PREFIX_TABS: Array<[string, NavTab]> = [
  ['/events', 'events'],
  ['/beitraege', 'beitraege'],
  ['/anmeldungen', 'anmeldungen'],
  ['/profil', 'profil'],
  ['/admin', 'profil'],
  ['/superuser', 'profil'],
  ['/installieren', 'profil'],
]

/** Ordnet einen Pfad genau einem Hauptnavigations-Tab zu — oder keinem (Login u. ä.). */
export function activeNavTab(path: string): NavTab | null {
  const clean = path.split(/[?#]/)[0]!.replace(/\/+$/, '') || '/'
  if (clean === '/' || /^\/\d+$/.test(clean)) return 'events'
  for (const [prefix, tab] of PREFIX_TABS) {
    if (clean === prefix || clean.startsWith(`${prefix}/`)) return tab
  }
  return null
}
