<script setup lang="ts">
import { de } from '@nuxt/ui/locale'
import type { NuxtError } from '#app'
import { hasPreviousPage, isNotFound } from '~~/shared/utils/error-page'

/**
 * Ersetzt `app.vue`, sobald ein Fehler die Seite verhindert, auch auf dem Server. Kein Layout,
 * keine Session, keine eigenen Daten: Daran kann es gerade liegen. `error` enthält technische
 * Meldungen und wird nie angezeigt.
 */
const props = defineProps<{ error: NuxtError }>()

const notFound = computed(() => isNotFound(props.error))
const title = computed(() => notFound.value ? 'Aus der Bahn geraten' : 'Da ist etwas gestolpert')

useAppHead()
useHead({ title: () => `${title.value} | Berlin Track Club` })

// Erst nach dem Einhängen: Der Server kennt keinen Verlauf.
const canGoBack = ref(false)
onMounted(() => {
  canGoBack.value = hasPreviousPage({
    routerBack: window.history.state?.back,
    referrer: document.referrer,
    origin: window.location.origin,
    historyLength: window.history.length,
    current: window.location.pathname,
  })
})

const toEvents = () => clearError({ redirect: '/' })
// Den Fehler räumt Nuxt nach dem Seitenwechsel selbst weg. Vorher erschiene die kaputte Seite noch einmal.
const goBack = () => window.history.back()
const reload = () => reloadNuxtApp({ force: true })

const BUTTON = 'h-12 text-base font-bold'
</script>

<template>
  <UApp
    :locale="de"
    :toaster="null"
  >
    <main class="pt-(--app-top-bar-height)">
      <AppHeroPage
        v-if="notFound"
        sign="404"
        :title="title"
        text="Diese Seite gibt es nicht oder nicht mehr."
      >
        <!-- Echter Link: Er geht auch, wenn die App selbst nicht startet. -->
        <UButton
          to="/"
          label="Zu den Events"
          block
          :class="BUTTON"
          @click.exact.prevent="toEvents"
        />
        <UButton
          v-if="canGoBack"
          label="Zurück"
          color="neutral"
          variant="outline"
          block
          :class="[BUTTON, 'bg-transparent']"
          @click="goBack"
        />
      </AppHeroPage>
      <AppHeroPage
        v-else
        icon="i-ph-warning-bold"
        :title="title"
        text="Versuch es noch einmal. Klappt es weiter nicht, schreib uns in Campai."
      >
        <UButton
          label="Neu laden"
          block
          :class="BUTTON"
          @click="reload"
        />
        <UButton
          to="/"
          label="Zu den Events"
          color="neutral"
          variant="outline"
          block
          :class="[BUTTON, 'bg-transparent']"
          @click.exact.prevent="toEvents"
        />
      </AppHeroPage>
    </main>
  </UApp>
</template>
