const PREVIEW_HOST_SUFFIX = '.btc-races.pages.dev'

/**
 * Basis für Links, die außerhalb der App landen: Login-Link, Kalender-Abo und Link-Vorschau.
 * `siteUrl` ist auf allen Previews die von `develop`. Damit sie auch auf der Preview eines Branches
 * gehen, führt der Link dort auf den Host der Anfrage zurück.
 *
 * Nur für eigene Preview-Hosts: Sonst könnte ein gefälschter Host-Header das Token umleiten.
 */
export function linkOrigin(requestUrl: URL, config: { siteUrl: string, isLive: boolean }): string {
  if (config.isLive || !requestUrl.hostname.endsWith(PREVIEW_HOST_SUFFIX)) return config.siteUrl
  return `https://${requestUrl.hostname}`
}
