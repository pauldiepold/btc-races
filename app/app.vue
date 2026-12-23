<script setup lang="ts">
import { de } from '@nuxt/ui/locale'

useSeoMeta({
  description: 'Wettkampf & Trainingsverwaltung des Berlin Track Clubs',
  ogTitle: 'Berlin Track Club',
  ogDescription: 'Wettkampf & Trainingsverwaltung des Berlin Track Clubs',
  twitterTitle: 'Berlin Track Club',
  twitterDescription: 'Wettkampf & Trainingsverwaltung des Berlin Track Clubs',
  twitterCard: 'summary_large_image',
})

// Statusleiste in der Farbe der Kopfleiste (`--ui-bg`)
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

// Der Hinweis auf Push steht nur in der Event-Liste, wenn die Antwort des Browsers beim Aufbau
// schon da ist (`usePushNotice`). Deshalb fragt jede Seite, mit der die App startet.
const { init: initPush } = usePushNotifications()
onMounted(() => initPush())

// `definePageMeta({ mobileNav: false })`: Seiten, die den unteren Rand selbst brauchen (Chat).
const route = useRoute()
const usesBottomEdge = computed(() => route.meta.mobileNav === false)
</script>

<template>
  <UApp
    :locale="de"
    :toaster="{
      position: 'top-center',
      duration: 3000,
      progress: false,
      // Unter der Kopfleiste, damit deren Knöpfe frei bleiben. Unten lägen Navigation, Anmelde-Leiste und Tastatur.
      ui: { viewport: 'top-[calc(max(var(--ui-header-height),var(--app-top-bar-bottom))+0.5rem)] max-w-88' },
    }"
  >
    <!-- Nicht `NuxtPwaAssets`: Das setzt ein eigenes `theme-color` und überschriebe die gewählte Darstellung. -->
    <NuxtPwaManifest />

    <NuxtLoadingIndicator
      color="#ffb700"
      :height="2"
      style="top: env(safe-area-inset-top)"
    />

    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>

    <!-- Außerhalb der Layouts, damit die Navigation beim Layout-Wechsel stehen bleibt -->
    <AuthState
      v-if="!usesBottomEdge"
      v-slot="{ loggedIn }"
    >
      <!-- Leerraum am Seitenende: schwebende Navigation (nur mobil) und sicherer Rand -->
      <div
        aria-hidden="true"
        class="h-[env(safe-area-inset-bottom)]"
        :class="loggedIn ? 'max-lg:h-(--mobile-nav-space)' : ''"
      />
      <MobileNavBar v-if="loggedIn" />
    </AuthState>
  </UApp>
</template>
