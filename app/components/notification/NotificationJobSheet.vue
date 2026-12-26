<script setup lang="ts">
import type { NotificationJobDetails, NotificationJobListItem } from '~~/shared/types/notifications'
import {
  CHANNEL_LABELS,
  channelResults,
  deliveryStatusLabel,
  groupDeliveryFailures,
  groupRecipients,
  retryLabel,
} from '~~/shared/utils/notification/notification-job-details'
import { isRetiredNotificationType, STORED_NOTIFICATION_TYPE_LABELS } from '~~/shared/utils/notification/notification-job-list'

/** Was von einem Versand ankam, warum etwas scheiterte, und erneut senden. Je Versand mit `:key` einhängen. */
const props = defineProps<{
  job: NotificationJobListItem
  /** Lädt die Liste neu, bevor das Sheet nach dem Senden schließt. */
  reload: () => Promise<unknown>
  /** Siehe `AppSheet`. */
  returnFocus: () => HTMLElement | null | undefined
}>()

const open = defineModel<boolean>('open', { required: true })

const details = ref<NotificationJobDetails | null>(null)
const loadFailed = ref(false)
let latestLoad = 0

async function load() {
  const request = ++latestLoad
  details.value = null
  loadFailed.value = false
  try {
    const loaded = await $fetch<NotificationJobDetails>(`/api/admin/notifications/${props.job.id}`)
    if (request === latestLoad) details.value = loaded
  }
  catch {
    if (request === latestLoad) loadFailed.value = true
  }
}

const recipientsOpen = ref(false)
const technicalOpen = ref(false)

const channels = computed(() => channelResults(details.value?.deliveries ?? []))
const failures = computed(() => groupDeliveryFailures(details.value?.deliveries ?? []))
const failedCount = computed(() => failures.value.reduce((sum, { deliveries }) => sum + deliveries.length, 0))
const recipients = computed(() => groupRecipients(details.value?.deliveries ?? []))

const CHANNEL_ICONS = { push: 'i-ph-bell', email: 'i-ph-envelope-simple' } as const
const STATE_CLASSES = {
  sent: 'text-(--status-positive)',
  failed: 'text-(--status-negative)',
  waiting: 'text-warning',
  skipped: 'text-default',
} as const

// ─── Erneut senden ────────────────────────────────────────────────────────────
/** Der Button steht nach dem Stand der Liste schon beim Laden da, damit das Sheet nicht springt. */
const retryButton = computed(() => {
  // Es ginge nichts mehr raus.
  if (isRetiredNotificationType(props.job.type)) return null
  if (details.value) return retryLabel(details.value)
  if (loadFailed.value) return null
  return props.job.failedCount || props.job.status === 'failed' ? 'Erneut senden' : null
})
const retrying = ref(false)
const retryFailed = ref(false)
const toast = useToast()

async function retry() {
  retrying.value = true
  retryFailed.value = false
  try {
    await $fetch(`/api/admin/notifications/${props.job.id}/retry`, { method: 'POST' })
    toast.add({ title: 'Geht gleich noch einmal raus', color: 'success' })
    await props.reload()
    open.value = false
  }
  catch {
    retryFailed.value = true
  }
  finally {
    retrying.value = false
  }
}

watch(open, (isOpen) => {
  if (!isOpen) return
  recipientsOpen.value = false
  technicalOpen.value = false
  retryFailed.value = false
  load()
}, { immediate: true })
</script>

<template>
  <AppSheet
    v-model:open="open"
    :title="STORED_NOTIFICATION_TYPE_LABELS[job.type] ?? job.type"
    :description="job.subject ?? undefined"
    :return-focus="returnFocus"
  >
    <div
      v-if="details"
      class="pb-3"
    >
      <ul
        v-if="channels.length"
        class="mt-3 flex gap-2.5"
      >
        <li
          v-for="{ channel, sent, total, state, notes } in channels"
          :key="channel"
          :data-channel="channel"
          class="min-w-0 flex-1 rounded-md border border-accented px-3.5 py-3"
        >
          <span class="flex items-center gap-1.5 text-sm text-muted">
            <UIcon
              :name="CHANNEL_ICONS[channel]"
              class="size-[18px] shrink-0"
            />{{ CHANNEL_LABELS[channel] }}
          </span>
          <span class="mt-1 block font-display text-2xl leading-7 font-bold">
            <span :class="STATE_CLASSES[state]">{{ sent }}</span><span class="text-base font-medium text-muted"> von {{ total }}</span>
          </span>
          <span
            v-for="note in notes"
            :key="note"
            class="mt-0.5 block text-sm text-muted"
          >{{ note }}</span>
        </li>
      </ul>
      <p
        v-else-if="details.status !== 'failed'"
        class="mt-3 text-muted"
      >
        {{ details.status === 'done' ? 'Keine Empfänger' : 'Wartet auf den Versand' }}
      </p>

      <template v-if="failures.length">
        <h3 class="mt-5 text-lg">
          Fehlgeschlagen <span class="font-medium text-muted">{{ failedCount }}</span>
        </h3>
        <div
          v-for="({ reason, errors, deliveries }, i) in failures"
          :key="i"
          data-failure
          class="mt-1 not-first-of-type:mt-3"
        >
          <p class="rounded-sm bg-(--status-negative-bg) px-3 py-2 text-sm wrap-anywhere">
            {{ reason }}
            <span
              class="block font-mono text-xs text-(--surface-text-muted)"
              :class="{ 'mt-0.5': reason }"
            >{{ errors[0] ?? 'Keine Fehlermeldung gespeichert' }}</span>
            <span
              v-if="errors.length > 1"
              class="mt-0.5 block text-xs text-(--surface-text-muted)"
            >und {{ errors.length - 1 }} ähnliche, siehe „Alle Empfänger“</span>
          </p>
          <ul class="divide-y divide-accented">
            <li
              v-for="delivery in deliveries"
              :key="`${delivery.channel}-${delivery.recipientId}`"
              class="flex min-h-11 items-center gap-3 py-2"
            >
              <span class="min-w-0 flex-1 font-semibold wrap-anywhere">{{ delivery.recipientName }}</span>
              <span class="shrink-0 text-sm text-muted">{{ CHANNEL_LABELS[delivery.channel] }}</span>
            </li>
          </ul>
        </div>
      </template>
      <template v-else-if="details.status === 'failed'">
        <h3 class="mt-3 text-lg">
          Nicht verschickt
        </h3>
        <!-- Datenbankfehler können sehr lang sein, ganz stehen sie unter „Technische Daten“. -->
        <p
          data-failure
          class="mt-1 rounded-sm bg-(--status-negative-bg) px-3 py-2"
        >
          <span class="line-clamp-6 font-mono text-xs wrap-anywhere text-(--surface-text-muted)">{{ details.error ?? 'Keine Fehlermeldung gespeichert' }}</span>
        </p>
      </template>

      <div class="-mx-4 mt-3 divide-y divide-accented border-y border-accented">
        <div v-if="recipients.length">
          <AppListRow
            title="Alle Empfänger"
            :expanded="recipientsOpen"
            @click="recipientsOpen = !recipientsOpen"
          >
            <template #trailing>
              <span class="text-muted">{{ recipients.length }}</span>
            </template>
          </AppListRow>
          <ul
            v-if="recipientsOpen"
            class="px-4 pb-2"
          >
            <li
              v-for="recipient in recipients"
              :key="recipient.id"
              class="py-2 text-sm wrap-anywhere text-muted"
            >
              <span class="block text-base font-semibold text-default">{{ recipient.name }}</span>
              <template
                v-for="{ channel, status, error } in recipient.deliveries"
                :key="channel"
              >
                <span class="block">{{ CHANNEL_LABELS[channel] }} <span :class="{ 'font-semibold text-(--status-negative)': status === 'failed' }">{{ deliveryStatusLabel({ status, error }) }}</span></span>
                <!-- Wartet sie noch, ist es der Fehler des letzten Versuchs. -->
                <span
                  v-if="error && status !== 'skipped'"
                  class="block font-mono text-xs"
                >{{ error }}</span>
              </template>
            </li>
          </ul>
        </div>
        <div>
          <AppListRow
            title="Technische Daten"
            :expanded="technicalOpen"
            @click="technicalOpen = !technicalOpen"
          />
          <div
            v-if="technicalOpen"
            class="px-4 pb-3 text-sm wrap-anywhere text-muted"
          >
            <p>Nummer {{ details.id }}</p>
            <p>Versuche, die Zustellungen anzulegen: {{ details.attempts }}</p>
            <p
              v-if="details.error"
              class="mt-1 font-mono text-xs text-(--status-negative)"
            >
              {{ details.error }}
            </p>
            <pre class="mt-2 font-mono text-xs whitespace-pre-wrap">{{ JSON.stringify(details.payload, null, 2) }}</pre>
          </div>
        </div>
      </div>
    </div>
    <div
      v-else-if="loadFailed"
      role="alert"
      class="py-4 text-center"
    >
      <p class="mb-4 text-muted">
        Die Einzelheiten konnten nicht geladen werden.
      </p>
      <UButton
        label="Erneut versuchen"
        color="neutral"
        variant="outline"
        class="h-11 bg-transparent"
        @click="load"
      />
    </div>
    <!-- Höhen wie die Felder je Kanal und die beiden Zeilen zum Aufklappen -->
    <div
      v-else
      role="status"
      aria-label="Einzelheiten werden geladen"
      class="pb-3"
    >
      <div class="mt-3 flex gap-2.5">
        <USkeleton
          v-for="i in 2"
          :key="i"
          class="h-[78px] flex-1 rounded-md"
        />
      </div>
      <div class="-mx-4 mt-3 divide-y divide-accented border-y border-accented">
        <div
          v-for="i in 2"
          :key="i"
          class="flex h-13 items-center px-4"
        >
          <USkeleton class="h-[15px] w-[40%] rounded-sm" />
        </div>
      </div>
    </div>

    <template
      v-if="retryButton"
      #footer
    >
      <UAlert
        v-if="retryFailed"
        role="alert"
        color="error"
        variant="subtle"
        title="Erneut senden hat nicht geklappt"
        description="Prüfe deine Verbindung und versuche es noch einmal."
      />
      <UButton
        :label="retryButton"
        block
        :disabled="!details"
        :loading="retrying"
        class="h-12 text-base font-bold"
        @click="retry"
      />
    </template>
  </AppSheet>
</template>
