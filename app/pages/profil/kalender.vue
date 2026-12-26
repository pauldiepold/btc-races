<script setup lang="ts">
import { hasAppleCalendar, webcalLink } from '~~/shared/utils/calendar/calendar-link'
import { CALENDAR_LEVEL_LABELS, CALENDAR_LEVELS } from '~~/shared/utils/calendar/calendar-settings'
import { EVENT_CATEGORIES } from '~~/shared/utils/registration/registration'

definePageMeta({ title: 'Kalender-Abo', layout: 'subpage' })

useHead({ title: 'Kalender-Abo | Berlin Track Club' })

const LEVEL_OPTIONS = CALENDAR_LEVELS.map(value => ({ value, label: CALENDAR_LEVEL_LABELS[value] }))

/** Menünamen am 25.12.2026 mit den Hilfeseiten von Google, Microsoft und Apple abgeglichen, nur den Menüpunkt am Mac nicht. */
const GUIDES = [
  {
    title: 'Google Kalender',
    intro: 'Das geht nur im Browser am Computer, nicht in der App.',
    steps: [
      'Öffne diese Seite am Computer und kopiere den Link.',
      'Öffne calendar.google.com.',
      'Klicke links bei „Weitere Kalender“ auf das Plus und dann auf „Per URL“.',
      'Füge den Link ein und klicke auf „Kalender hinzufügen“.',
    ],
    outro: 'Danach erscheint der Kalender auch in der App auf dem Handy. Fehlt er dort, schalte ihn in den Einstellungen der App ein.',
  },
  {
    title: 'Outlook',
    intro: 'Das geht nur in Outlook im Web, nicht in der App.',
    steps: [
      'Kopiere den Link.',
      'Öffne outlook.com im Browser und wechsle zum Kalender.',
      'Wähle „Kalender hinzufügen“ und dann „Vom Web abonnieren“.',
      'Füge den Link ein und wähle „Importieren“.',
    ],
    outro: 'Danach erscheint der Kalender auch in der Outlook-App.',
  },
  {
    title: 'iPhone und Mac',
    intro: 'Öffne diese Seite auf dem Gerät und tippe auf „Kalender abonnieren“. Klappt das nicht, geht es von Hand:',
    steps: [
      'Kopiere den Link.',
      'iPhone: Tippe in der Kalender-App auf „Kalender“, dann auf „Kalender hinzufügen“ und „Kalenderabonnement hinzufügen“.',
      'Mac: Wähle in der Kalender-App „Ablage“ und dann „Neues Kalenderabonnement“.',
      'Füge den Link ein und bestätige.',
    ],
  },
]

const toast = useToast()
const back = useBackLink({ to: '/profil', label: 'Profil' })
const id = useId()

const { loaded, link, settings, status, refresh, setSetting, resetLink } = useCalendarSubscription({
  onError: () => toast.add({ title: 'Das wurde nicht gespeichert. Versuche es noch einmal.', color: 'error' }),
})

const isApple = hasAppleCalendar(import.meta.server ? useRequestHeader('user-agent') ?? '' : navigator.userAgent)

async function copyLink() {
  try {
    await navigator.clipboard.writeText(link.value!)
    toast.add({ title: 'Link kopiert', color: 'success' })
  }
  catch {
    toast.add({ title: 'Konnte Link nicht kopieren', color: 'error' })
  }
}

const openGuide = ref<string>()

const { open: resetOpen, loading: resetting, problem: resetProblem, confirm: confirmReset } = useConfirmedAction({
  failedTitle: 'Link wurde nicht zurückgesetzt',
  run: async () => {
    await resetLink()
    toast.add({ title: 'Der alte Link ist ungültig', description: 'Abonniere den Kalender jetzt neu.', color: 'success' })
    return undefined
  },
})

await loaded
</script>

<template>
  <div>
    <AppTopBar
      title="Kalender-Abo"
      large-title
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />

    <!-- Den Leerraum für Navigation und sicheren Rand bringt app.vue mit. -->
    <div class="mx-auto w-full max-w-(--app-column-width) lg:pb-14">
      <AppEmptyState
        v-if="status === 'error' && !link"
        role="alert"
        icon="i-ph-wifi-slash"
        title="Kalender-Abo konnte nicht geladen werden"
        description="Prüfe deine Verbindung und versuche es noch einmal."
      >
        <UButton
          label="Erneut versuchen"
          class="h-11 px-4 text-base font-bold"
          @click="refresh()"
        />
      </AppEmptyState>

      <template v-else>
        <section aria-label="Kalender-Abo einrichten">
          <div class="px-4 pt-3 pb-5">
            <p>
              Abonniere deinen persönlichen Kalender einmal in deiner Kalender-App. Neue, geänderte und abgesagte Events
              erscheinen dort dann von selbst.
            </p>
            <div class="mt-4 flex flex-wrap gap-2">
              <!-- `webcal:` öffnet die Kalender-App, die Seite bleibt stehen. -->
              <UButton
                v-if="isApple"
                label="Kalender abonnieren"
                :to="link && webcalLink(link)"
                :disabled="!link"
                external
                class="h-12 grow justify-center px-3 text-base font-bold"
              />
              <UButton
                label="Link kopieren"
                :disabled="!link"
                :color="isApple ? 'neutral' : 'primary'"
                :variant="isApple ? 'outline' : 'solid'"
                class="h-12 grow justify-center px-3 text-base font-bold"
                :class="{ 'bg-transparent': isApple }"
                @click="copyLink"
              />
            </div>
            <p class="mt-3 text-sm text-muted">
              Änderungen kommen oft erst nach einem Tag im Kalender an. Kurzfristige Absagen bekommst du per Push oder E-Mail.
            </p>
          </div>

          <div class="divide-y divide-accented border-y border-accented">
            <div
              v-for="(guide, index) in GUIDES"
              :key="guide.title"
            >
              <AppListRow
                :title="`Anleitung für ${guide.title}`"
                :expanded="openGuide === guide.title"
                :aria-controls="openGuide === guide.title ? `${id}-guide-${index}` : undefined"
                @click="openGuide = openGuide === guide.title ? undefined : guide.title"
              />
              <div
                v-if="openGuide === guide.title"
                :id="`${id}-guide-${index}`"
                class="space-y-2 px-4 pt-1.5 pb-4 text-[15px] wrap-anywhere"
              >
                <p>{{ guide.intro }}</p>
                <ol class="list-decimal space-y-1 pl-5 marker:text-muted">
                  <li
                    v-for="step in guide.steps"
                    :key="step"
                  >
                    {{ step }}
                  </li>
                </ol>
                <p v-if="guide.outro">
                  {{ guide.outro }}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section
          :aria-labelledby="`${id}-selection`"
          class="mt-6"
        >
          <h2
            :id="`${id}-selection`"
            class="px-4 pb-0.5 text-sm leading-5 tracking-normal text-muted"
          >
            Diese Events kommen in den Kalender
          </h2>
          <div class="mx-4 divide-y divide-accented">
            <AppChoiceRow
              v-for="category in EVENT_CATEGORIES"
              :key="category"
              :title="eventCategoryNouns[category].plural"
              :options="LEVEL_OPTIONS"
              :model-value="settings?.[category] ?? null"
              :disabled="!settings"
              @update:model-value="level => level && setSetting(category, level)"
            />
            <!-- Bis die Einstellung geladen ist, steht der Schalter gesperrt in der Voreinstellung. -->
            <AppSwitchRow
              label="Zusagen als „beschäftigt“ eintragen"
              description="Alle anderen Termine stehen immer als „frei“ im Kalender."
              :model-value="settings?.blocksTime ?? true"
              :disabled="!settings"
              class="py-3"
              @update:model-value="on => setSetting('blocksTime', on)"
            />
          </div>
        </section>

        <section
          aria-label="Link zurücksetzen"
          class="mt-6 border-y border-accented"
        >
          <AppListRow
            icon="i-ph-arrows-clockwise"
            title="Link zurücksetzen"
            description="Falls jemand anderes deinen Link kennt"
            destructive
            :chevron="false"
            aria-haspopup="dialog"
            @click="resetOpen = true"
          />
        </section>
      </template>
    </div>

    <AppConfirm
      v-model:open="resetOpen"
      title="Link zurücksetzen?"
      description="Der alte Link ist sofort ungültig. Du musst den Kalender danach auf allen Geräten neu abonnieren und das alte Kalender-Abo in der Kalender-App selbst löschen."
      confirm-label="Zurücksetzen"
      destructive
      :loading="resetting"
      :cancel-disabled="resetting"
      :problem="resetProblem"
      @confirm="confirmReset"
    />
  </div>
</template>
