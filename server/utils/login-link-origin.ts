const PREVIEW_HOST_SUFFIX = '.btc-races.pages.dev'

/**
 * Basis des Login-Links. `siteUrl` ist auf allen Previews die von `develop`. Damit der Login auch auf
 * der Preview eines Branches geht, führt der Link dort auf den Host der Anfrage zurück.
 *
 * Nur für eigene Preview-Hosts: Sonst könnte ein gefälschter Host-Header das Token umleiten.
 */
export function loginLinkOrigin(requestUrl: URL, config: { siteUrl: string, isLive: boolean }): string {
  if (config.isLive || !requestUrl.hostname.endsWith(PREVIEW_HOST_SUFFIX)) return config.siteUrl
  return `https://${requestUrl.hostname}`
}
