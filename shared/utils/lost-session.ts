/** Die eigene API hat eine Anfrage mit 401 abgelehnt. Ob wirklich die Session fehlt, weiß nur der Server. */
export function hintsAtLostSession({ status, url }: { status: number, url: string }, origin: string): boolean {
  return status === 401 && url.startsWith(`${origin}/api/`)
}
