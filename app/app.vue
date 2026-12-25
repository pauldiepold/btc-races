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

// Gilt für alle Seiten, die Event-Seite setzt ihr eigenes Bild.
defineOgImage('Default', {}, OG_IMAGE_SIZES)

useAppHead()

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
      ui: { viewport: 'app-toaster top-[calc(var(--app-top-bar-bottom)+0.25rem)] max-w-88' },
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
