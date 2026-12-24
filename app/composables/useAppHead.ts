/** Angaben im `head`, die jede Ansicht braucht: `app.vue` und die Fehlerseite, die ohne sie auskommen muss. */
export function useAppHead() {
  // Statusleiste in der Farbe der Kopfleiste (`--ui-bg`). Ändert sie sich, auch das Manifest in `nuxt.config.ts` nachziehen.
  const colorMode = useColorMode()
  const themeColor = computed(() => colorMode.value === 'dark' ? '#09090b' : '#ffffff')

  useHead({
    meta: [
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { name: 'theme-color', content: themeColor },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
      { name: 'apple-mobile-web-app-title', content: 'Berlin Track Club' },
    ],
    htmlAttrs: {
      lang: 'de',
    },
  })
}
