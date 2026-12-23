/** Setzt der Server, wenn eine öffentliche Event-Route ohne Session antwortet, also mit der Gast-Ansicht. */
export const GUEST_VIEW_HEADER = 'x-guest-view'

/**
 * Die Antwort passt nicht zu einem eingeloggten Mitglied: abgelehnt, Gast-Ansicht oder ein Event,
 * das Gäste nicht sehen dürfen. Ob wirklich die Session fehlt, weiß nur der Server.
 */
export function hintsAtLostSession(
  { status, url, guestView = false }: { status: number, url: string, guestView?: boolean },
  origin: string,
): boolean {
  if (!url.startsWith(`${origin}/api/`)) return false
  return status === 401 || guestView || (status === 404 && url.startsWith(`${origin}/api/events/`))
}
