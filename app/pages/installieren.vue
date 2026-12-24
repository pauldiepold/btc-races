<script setup lang="ts">
import type { Platform } from '~~/shared/types/platform'
import { pushAfterInstall } from '~~/shared/utils/push-state'

definePageMeta({ title: 'App installieren', layout: 'subpage' })

useSeoMeta({
  title: 'App installieren | Berlin Track Club',
  description: 'So installierst du die Berlin-Track-Club-App auf deinem Smartphone oder Desktop.',
})

const PLATFORMS: { value: Platform, label: string, icon: string }[] = [
  { value: 'ios', label: 'iPhone', icon: 'i-ph-apple-logo' },
  { value: 'android', label: 'Android', icon: 'i-ph-android-logo' },
  { value: 'desktop', label: 'Desktop', icon: 'i-ph-desktop' },
]

const STEPS: Record<Platform, { icon: string, text: string }[]> = {
  ios: [
    { icon: 'i-ph-compass', text: 'Öffne events.berlin-track-club.de in Safari.' },
    { icon: 'i-ph-share-fat', text: 'Tippe unten in der Leiste auf das Teilen-Symbol.' },
    { icon: 'i-ph-plus-square', text: 'Wähle „Zum Home-Bildschirm" aus der Liste.' },
    { icon: 'i-ph-check-circle', text: 'Tippe oben rechts auf „Hinzufügen".' },
    { icon: 'i-ph-house', text: 'Öffne die App über das neue Icon auf dem Home-Bildschirm.' },
  ],
  android: [
    { icon: 'i-ph-globe', text: 'Öffne events.berlin-track-club.de in Chrome.' },
    { icon: 'i-ph-dots-three-vertical', text: 'Tippe oben rechts auf das Menü (⋮).' },
    { icon: 'i-ph-download-simple', text: 'Wähle „App installieren" bzw. „Zum Startbildschirm hinzufügen".' },
    { icon: 'i-ph-house', text: 'Öffne die App über das neue Icon auf dem Startbildschirm.' },
  ],
  desktop: [
    { icon: 'i-ph-globe', text: 'Öffne events.berlin-track-club.de in Chrome oder Edge.' },
    { icon: 'i-ph-download-simple', text: 'Klicke rechts in der Adressleiste auf das Installations-Symbol.' },
    { icon: 'i-ph-check-circle', text: 'Bestätige mit „Installieren".' },
  ],
}

const { loggedIn } = useUserSession()
const back = useBackLink(() => loggedIn.value ? { to: '/profil', label: 'Profil' } : { to: '/', label: 'Events' })
const push = usePushNotifications()

// Der Server erkennt das Gerät am User-Agent, der Browser übernimmt das Ergebnis beim Hydrieren.
const detected = useState<Platform>('device-platform', () => import.meta.server
  ? detectPlatform(useRequestHeader('user-agent') ?? '')
  : detectPlatform(navigator.userAgent, navigator.maxTouchPoints))
const platform = ref(detected.value)
const steps = computed(() => STEPS[platform.value])

// Installierte App und Push kennt nur der Browser. Bis zum Einhängen gilt, was der Server gezeigt hat.
const mounted = ref(import.meta.client && !useNuxtApp().isHydrating)
const isInstalled = computed(() => mounted.value && push.isInstalledPwa.value)
const pushStep = computed(() => pushAfterInstall({
  loggedIn: loggedIn.value,
  state: mounted.value ? push.state.value : 'unknown',
  enabled: push.isPushOn.value,
}))

onMounted(() => {
  // Ein iPad meldet sich als Mac, das erkennt erst der Browser an den Touch-Punkten.
  const actual = detectPlatform(navigator.userAgent, navigator.maxTouchPoints)
  if (actual !== detected.value) detected.value = platform.value = actual
  mounted.value = true
  push.init({ reconcile: true })
})

const helpOpen = ref(false)
</script>

<template>
  <div>
    <AppTopBar
      title="App installieren"
      large-title
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />

    <!-- Den Leerraum für Navigation und sicheren Rand bringt app.vue mit. -->
    <div class="mx-auto w-full max-w-(--app-column-width) lg:pb-14">
      <!-- Der Server kennt die installierte App nicht. Dort tauscht das CSS Anleitung und Meldung vom ersten Bild an. -->
      <AppEmptyState
        accent
        icon="i-ph-check-circle"
        title="Die App ist schon installiert"
        description="Du nutzt sie gerade."
        :class="{ 'not-[@media(display-mode:standalone)]:hidden': !isInstalled }"
      />

      <div
        v-if="!isInstalled"
        class="px-4 pb-6 [@media(display-mode:standalone)]:hidden"
      >
        <p class="pt-3 text-muted">
          Im Vollbild, mit eigenem Icon. Auf dem iPhone gibt es Push nur in der installierten App.
        </p>

        <div
          role="radiogroup"
          aria-label="Gerät"
          class="mt-4 flex rounded-md bg-accented p-0.75 dark:bg-muted"
        >
          <label
            v-for="option in PLATFORMS"
            :key="option.value"
            class="relative flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-primary"
            :class="platform === option.value ? 'bg-default text-default shadow-(--selected-shadow) dark:bg-(--ui-border-accented)' : 'text-muted hover:text-default'"
          >
            <!-- `autocomplete`: Firefox stellt sonst beim Neuladen eine alte Auswahl her. -->
            <input
              v-model="platform"
              type="radio"
              name="platform"
              class="sr-only"
              autocomplete="off"
              :value="option.value"
            >
            <UIcon
              :name="option.icon"
              class="size-[18px]"
            />
            {{ option.label }}
          </label>
        </div>

        <div
          v-if="platform === 'ios'"
          class="mt-4 flex gap-2.5 rounded-sm bg-(--status-tentative-bg) px-3.5 py-3 text-sm"
        >
          <UIcon
            name="i-ph-compass"
            class="mt-px size-5 shrink-0 text-(--status-tentative)"
          />
          <div class="min-w-0">
            <p class="font-semibold text-(--status-tentative)">
              Das geht nur in Safari
            </p>
            <p>Kommst du aus WhatsApp oder Instagram, tippe auf „•••“ und dann „In Safari öffnen“.</p>
          </div>
        </div>

        <ol class="mt-5">
          <li
            v-for="(step, index) in steps"
            :key="step.text"
            class="relative flex gap-3.5 pb-5 last:pb-0"
          >
            <!-- Linie zum nächsten Schritt -->
            <span
              v-if="index < steps.length - 1"
              aria-hidden="true"
              class="absolute top-9 bottom-0 left-[17px] w-px bg-(--ui-border-accented)"
            />
            <span
              aria-hidden="true"
              class="flex size-9 shrink-0 items-center justify-center rounded-full bg-(--accent-bg) font-display font-bold text-(--accent-text)"
            >{{ index + 1 }}</span>
            <span class="min-w-0 flex-1 pt-1.5 wrap-anywhere">{{ step.text }}</span>
            <UIcon
              :name="step.icon"
              class="mt-1.5 size-6 shrink-0 text-muted"
            />
          </li>
        </ol>
      </div>

      <div
        v-if="pushStep || (platform === 'ios' && !isInstalled)"
        class="divide-y divide-accented border-y border-accented"
        :class="{ '[@media(display-mode:standalone)]:hidden': !pushStep }"
      >
        <!-- Beide Fassungen sind gleich hoch, damit beim Umschalten nichts springt. -->
        <AppListRow
          v-if="pushStep === 'done'"
          icon="i-ph-bell-ringing"
          title="Push ist an"
          description="Auf diesem Gerät"
        />
        <AppListRow
          v-else-if="pushStep === 'todo'"
          icon="i-ph-bell"
          title="Danach Push einschalten"
          description="In der App unter Benachrichtigungen"
          to="/profil/benachrichtigungen"
        />
        <AppListRow
          v-if="platform === 'ios' && !isInstalled"
          icon="i-ph-question"
          title="Oben steht noch eine Adresszeile?"
          description="Dann ist es nur ein Lesezeichen. So geht’s"
          aria-haspopup="dialog"
          class="[@media(display-mode:standalone)]:hidden"
          @click="helpOpen = true"
        />
      </div>
    </div>

    <AppSheet
      v-model:open="helpOpen"
      title="Hat es geklappt?"
    >
      <div class="space-y-3">
        <p>
          Wenn die App vom Home-Bildschirm im Vollbild <strong>ohne Safari-Adressleiste</strong>
          startet, ist sie richtig installiert. Öffnet sich stattdessen nur ein Lesezeichen
          <em>mit</em> Adressleiste, hat die Installation nicht funktioniert.
        </p>
        <p>
          Klappt es auch nach dem Weg über Safari nicht — meld dich kurz bei Paul,
          am besten mit iOS-Version und iPhone-Modell. Dann kann er dem Fehler nachgehen.
        </p>
      </div>
    </AppSheet>
  </div>
</template>
