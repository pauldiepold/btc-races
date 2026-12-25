import { startupImagePath, STARTUP_SCREENS } from '~~/shared/data/startup-images'

const BAR_COLORS = {
  live: { dark: '#09090b', light: '#ffffff' },
  preview: { dark: '#2e1465', light: '#ede4ff' },
  local: { dark: '#083344', light: '#cffafe' },
}

/** Angaben im `head`, die jede Ansicht braucht: `app.vue` und die Fehlerseite, die ohne sie auskommen muss. */
export function useAppHead() {
  // Statusleiste in der Farbe der Kopfleiste. `live` ist `--ui-bg`; ändert es sich, auch das Manifest in
  // `nuxt.config.ts` nachziehen. Die anderen beiden sind `--stage-bar-bg` in `main.css`.
  const { stage } = useRuntimeConfig().public
  const barColors = BAR_COLORS[stage as keyof typeof BAR_COLORS] ?? BAR_COLORS.live
  const colorMode = useColorMode()
  const themeColor = computed(() => colorMode.value === 'dark' ? barColors.dark : barColors.light)

  useHead({
    meta: [
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { name: 'theme-color', content: themeColor },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
      { name: 'apple-mobile-web-app-title', content: 'Berlin Track Club' },
    ],
    link: STARTUP_SCREENS.map(screen => ({
      rel: 'apple-touch-startup-image',
      href: startupImagePath(screen),
      media: `screen and (device-width: ${screen.width}px) and (device-height: ${screen.height}px) and (-webkit-device-pixel-ratio: ${screen.ratio}) and (orientation: portrait)`,
    })),
    htmlAttrs: {
      'lang': 'de',
      'data-stage': stage,
    },
  })
}
