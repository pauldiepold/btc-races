/** Bedingungen für den Hinweis auf Push, für den Banner wie für die Zeile in der Liste. */
export function needsPushNotice(state: {
  loggedIn: boolean
  supported: boolean
  /** iPhone oder iPad ohne installierte App: Der Browser kann kein Push, die App schon. */
  needsInstall: boolean
  subscribed: boolean
  dismissed: boolean
}): boolean {
  return state.loggedIn && (state.supported || state.needsInstall) && !state.subscribed && !state.dismissed
}

/**
 * Ob die Liste beim Aufbau eine Zeile für den Hinweis bekommt. Später kommt keine dazu:
 * Die Liste darf nicht springen. Weiß der Browser noch nicht, ob er nötig ist, erscheint
 * der Hinweis erst beim nächsten Besuch.
 */
export function reservesPushNotice(visit: {
  /** Der Browser hat geantwortet. */
  known: boolean
  needed: boolean
  /** Zurück zur Liste: Sie muss so hoch sein wie beim Verlassen. */
  returning: boolean
  /** Ob die Liste beim letzten Besuch die Zeile hatte. */
  shownBefore: boolean
}): boolean {
  return visit.known && visit.needed && (!visit.returning || visit.shownBefore)
}
