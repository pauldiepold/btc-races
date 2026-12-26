import { linkOrigin } from '~~/shared/utils/auth/link-origin'

/**
 * Adressen der Vorschaubilder auf Branch-Previews: Ohne das zeigten sie auf `develop` (`siteUrl`), und
 * WhatsApp bekäme das Bild, das der Code dort zeichnet.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('site-config:init', ({ event, siteConfig }) => {
    const { siteUrl, isLive } = useRuntimeConfig().public
    const url = linkOrigin(getRequestURL(event as Parameters<typeof getRequestURL>[0]), { siteUrl, isLive })
    if (url !== siteUrl) siteConfig.push({ _context: 'branch-preview', url })
  })
})
