<script setup lang="ts">
import type { NotificationDeliveryStatus, NotificationJobDetails, NotificationJobListItem } from '~~/shared/types/notifications'
import { NOTIFICATION_TYPE_LABELS } from '~~/shared/utils/notification-job-list'

/** Einzelheiten zu einem Versand und erneut senden. Je Versand mit `:key` einhängen. Übergangsstand, #418 ersetzt den Inhalt. */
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

async function load() {
  loadFailed.value = false
  try {
    details.value = await $fetch<NotificationJobDetails>(`/api/admin/notifications/${props.job.id}`)
  }
  catch {
    loadFailed.value = true
  }
}

watch(open, (isOpen) => {
  if (isOpen) load()
}, { immediate: true })

const STATUS_LABELS: Record<NotificationDeliveryStatus, string> = {
  pending: 'wartet',
  sent: 'verschickt',
  failed: 'fehlgeschlagen',
  skipped: 'übersprungen',
}

const canRetry = computed(() => props.job.failedCount > 0 || props.job.status === 'failed')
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
</script>

<template>
  <AppSheet
    v-model:open="open"
    :title="NOTIFICATION_TYPE_LABELS[job.type] ?? job.type"
    :description="job.subject ?? undefined"
    :return-focus="returnFocus"
  >
    <template v-if="details">
      <h3 class="mt-3 text-lg">
        Zustellungen <span class="font-medium text-muted">{{ details.deliveries.length }}</span>
      </h3>
      <ul class="divide-y divide-accented">
        <li
          v-for="delivery in details.deliveries"
          :key="`${delivery.channel}-${delivery.recipientId}`"
          class="py-2.5 wrap-anywhere"
        >
          <span class="font-semibold">{{ delivery.recipientName }}</span>
          <span class="block text-sm text-muted">{{ delivery.channel === 'email' ? 'E-Mail' : 'Push' }}, <span :class="{ 'font-semibold text-(--status-negative)': delivery.status === 'failed' }">{{ STATUS_LABELS[delivery.status] }}</span></span>
          <span
            v-if="delivery.error"
            class="mt-0.5 block font-mono text-xs text-muted"
          >{{ delivery.error }}</span>
        </li>
      </ul>

      <h3 class="mt-4 text-lg">
        Technische Daten
      </h3>
      <p class="mt-1 text-sm text-muted">
        Nummer {{ job.id }}, Versuche: {{ details.attempts }}
      </p>
      <p
        v-if="details.error"
        class="mt-1 font-mono text-xs wrap-anywhere text-(--status-negative)"
      >
        {{ details.error }}
      </p>
      <pre class="mt-2 mb-3 font-mono text-xs wrap-anywhere whitespace-pre-wrap text-muted">{{ JSON.stringify(details.payload, null, 2) }}</pre>
    </template>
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
    <div
      v-else
      role="status"
      aria-label="Einzelheiten werden geladen"
      class="flex flex-col gap-4 py-4"
    >
      <USkeleton
        v-for="i in 4"
        :key="i"
        class="h-10 rounded-sm"
      />
    </div>

    <template
      v-if="canRetry"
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
        label="Erneut senden"
        block
        :loading="retrying"
        class="h-12 text-base font-bold"
        @click="retry"
      />
    </template>
  </AppSheet>
</template>
