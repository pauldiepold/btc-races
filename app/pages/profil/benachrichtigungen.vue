<script setup lang="ts">
import type { NotificationChannel } from '~~/shared/types/notifications'
import { activeChannelsLabel, type NotificationTopic } from '~~/shared/utils/notification/notification-topics'

definePageMeta({ title: 'Benachrichtigungen', layout: 'subpage' })

useHead({ title: 'Benachrichtigungen | Berlin Track Club' })

const { user } = useUserSession()
const toast = useToast()
const back = useBackLink({ to: '/profil', label: 'Profil' })
const groupId = useId()

const { loaded, groups, hasPushDevice, movedToPush, status, refresh, setChannel } = useNotificationPreferences({ onError: showFailure })

const sheetOpen = ref(false)
const openTitle = ref<string>()
const failed = ref(false)
// Bleibt nach dem Schließen stehen, damit der Inhalt beim Ausblenden nicht verschwindet.
const openTopic = computed(() => groups.value?.flatMap(group => group.topics).find(({ title }) => title === openTitle.value))

async function openSheet(topic: NotificationTopic) {
  failed.value = false
  openTitle.value = topic.title
  // Beim ersten Mal muss das Sheet erst da sein.
  await nextTick()
  sheetOpen.value = true
}

function change(topic: NotificationTopic, channel: NotificationChannel, enabled: boolean) {
  failed.value = false
  setChannel(topic, channel, enabled)
}

function showFailure(topic: NotificationTopic) {
  if (!left && sheetOpen.value && openTitle.value === topic.title) failed.value = true
  else toast.add({ title: 'Das wurde nicht gespeichert. Versuche es noch einmal.', color: 'error' })
}

// Wer die Seite samt offenem Sheet verlässt, soll den Fehler trotzdem sehen.
let left = false
onBeforeUnmount(() => {
  left = true
})

await loaded
</script>

<template>
  <div>
    <AppTopBar
      title="Benachrichtigungen"
      large-title
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />

    <!-- Den Leerraum für Navigation und sicheren Rand bringt app.vue mit. -->
    <div class="mx-auto w-full max-w-(--app-column-width) lg:pb-14">
      <PushDeviceRow />
      <div role="status">
        <p
          v-if="movedToPush"
          class="mx-4 mt-4 flex gap-2.5 rounded-sm bg-accented px-3 py-2.5 text-sm"
        >
          <UIcon
            name="i-ph-info"
            class="size-5 shrink-0 text-(--surface-text-muted)"
          />
          Persönliche Nachrichten, etwa zur LADV-Meldung, kommen jetzt als Push statt als E-Mail.
        </p>
      </div>

      <template v-if="groups">
        <section
          v-for="(group, index) in groups"
          :key="group.title"
          :aria-labelledby="`${groupId}-${index}`"
          class="mt-6"
        >
          <h2
            :id="`${groupId}-${index}`"
            class="px-4 pb-0.5 text-sm leading-5 tracking-normal text-muted"
          >
            {{ group.title }}
          </h2>
          <!-- Trennlinie über jeder Zeile außer der ersten, mit Abstand zum Rand -->
          <div class="*:not-first:before:absolute *:not-first:before:inset-x-4 *:not-first:before:top-0 *:not-first:before:h-px *:not-first:before:bg-(--ui-border-accented)">
            <AppListRow
              v-for="topic in group.topics"
              :key="topic.title"
              :title="topic.title"
              aria-haspopup="dialog"
              @click="openSheet(topic)"
            >
              <template #trailing>
                <span class="shrink-0 text-[15px] text-muted">{{ activeChannelsLabel(topic, hasPushDevice) }}</span>
              </template>
            </AppListRow>
          </div>
        </section>
        <p class="mt-5.5 px-4 text-sm wrap-anywhere text-muted">
          E-Mails gehen an {{ user?.email }}.
        </p>
      </template>

      <AppEmptyState
        v-else-if="status === 'error'"
        role="alert"
        icon="i-ph-wifi-slash"
        title="Einstellungen konnten nicht geladen werden"
        description="Prüfe deine Verbindung und versuche es noch einmal."
      >
        <UButton
          label="Erneut versuchen"
          class="h-11 px-4 text-base font-bold"
          @click="refresh()"
        />
      </AppEmptyState>

      <NotificationTopicSkeleton v-else />
    </div>

    <NotificationTopicSheet
      v-if="openTopic"
      v-model:open="sheetOpen"
      :topic="openTopic"
      :has-push-device="hasPushDevice"
      :failed="failed"
      @change="(channel, enabled) => change(openTopic!, channel, enabled)"
    />
  </div>
</template>
