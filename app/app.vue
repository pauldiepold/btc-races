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

const TOAST_ICONS: Record<string, string> = {
  success: 'i-ph-check-circle-fill',
  warning: 'i-ph-warning-fill',
  error: 'i-ph-warning-circle-fill',
}

// Icon nach Farbe, damit es nicht an jedem Aufruf steht. Schließen kann man nur, was von selbst stehen bleibt.
// `sync`: noch bevor der Toast gerendert ist.
const { toasts } = useToast()
watch(toasts, (list) => {
  for (const toast of list) {
    toast.icon ??= TOAST_ICONS[toast.color ?? '']
    toast.close ??= toast.duration === 0
  }
}, { flush: 'sync' })
</script>

<template>
  <UApp
    :locale="de"
    :toaster="{
      position: 'top-center',
      duration: 3000,
      progress: false,
      // Unter der Kopfleiste, damit deren Knöpfe frei bleiben. Unten lägen Navigation, Anmelde-Leiste und Tastatur.
      // `clip-path`: Beim Hereingleiten kommt der Streifen unter der Leiste hervor, statt über sie zu laufen.
      ui: { viewport: 'app-toaster top-(--app-top-bar-bottom) w-full [clip-path:inset(0_-100vw_-100vh)] sm:w-full lg:top-[calc(var(--app-top-bar-bottom)+0.5rem)] lg:w-96' },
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
