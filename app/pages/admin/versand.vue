<script setup lang="ts">
import type { NotificationJobListItem } from '~~/shared/types/notifications'
import { activeNotificationJobFilters } from '~~/shared/utils/notification/notification-job-filter'

definePageMeta({ title: 'Versand', layout: 'subpage' })

useHead({ title: 'Versand | Berlin Track Club' })

const back = useBackLink({ to: '/profil', label: 'Profil' })
const toast = useToast()

const topBar = useTemplateRef('topBar')
const list = useTemplateRef('list')
const filterBar = useTemplateRef('filterBar')

const { filter, change: changeFilter, reset: resetFilter, sheetOpen } = useNotificationJobFilter(list)
const activeFilters = computed(() => activeNotificationJobFilters(filter.value))
const activeFiltersHeight = ref(0)

const { loaded, summary, status: summaryStatus, update: updateSummary } = useNotificationSummary()
const waiting = computed(() => summary.value?.waiting ?? 0)

async function updateAll() {
  await Promise.all([updateSummary(), list.value?.update()])
}

// ─── Jetzt senden ─────────────────────────────────────────────────────────────
const sending = ref(false)

async function sendNow() {
  sending.value = true
  try {
    const { sent, failed, skipped, completed } = await $fetch<Record<'sent' | 'failed' | 'skipped' | 'completed', number>>('/api/admin/notifications/process', { method: 'POST' })
    await updateAll()
    if (waiting.value && !sent && !failed && !skipped && !completed) {
      toast.add({
        title: 'Gerade ist nichts an der Reihe',
        description: 'Was gescheitert ist, wird nach ein paar Minuten von selbst noch einmal versucht.',
      })
    }
  }
  catch {
    toast.add({
      title: 'Senden hat nicht geklappt',
      description: 'Prüfe deine Verbindung und versuche es noch einmal.',
      color: 'error',
    })
    // Ein Teil kann trotzdem raus sein.
    await updateAll()
  }
  finally {
    sending.value = false
  }
  await nextTick()
  // Der Hinweis ist samt Button weg.
  if (!waiting.value && document.activeElement === document.body) topBar.value?.focusTarget()?.focus({ preventScroll: true })
}

// ─── Sheets ───────────────────────────────────────────────────────────────────
const filterOpen = ref(false)
const selected = shallowRef<NotificationJobListItem | null>(null)
const jobOpen = ref(false)

watch(() => filterOpen.value || jobOpen.value, open => sheetOpen.value = open)

async function openJob(job: NotificationJobListItem) {
  selected.value = job
  // Das Sheet erst für diesen Versand einhängen, dann öffnen.
  await nextTick()
  jobOpen.value = true
}

/** Die Zeile oder, wenn sie nach dem erneuten Senden unter „Fehlgeschlagen“ fehlt, der Titel. */
const jobReturnFocus = () =>
  (list.value?.$el as HTMLElement | undefined)?.querySelector<HTMLElement>(`[data-job="${selected.value!.id}"]`)
  ?? topBar.value?.focusTarget()

await loaded
</script>

<template>
  <div
    class="[--job-filters-top:var(--app-top-bar-height)] lg:[--job-filters-top:calc(var(--ui-header-height)+3.75rem)]"
    :style="{ '--job-list-top': `calc(var(--job-filters-top) + ${activeFiltersHeight}px)` }"
  >
    <!--
      Über der Liste kleben mobil die Kopfleiste, am Desktop Kopfnavigation und Filterzeile
      (`--job-filters-top`), darunter die gesetzten Filter (`--job-list-top`).
    -->
    <AppTopBar
      ref="topBar"
      title="Versand"
      large-title
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />

    <!-- Leerraum am Seitenende, mobil für die Filterleiste. Den für Navigation und sicheren Rand bringt app.vue mit. -->
    <div class="mx-auto w-full max-w-(--app-column-width) pb-14">
      <NotificationJobFilterBar
        ref="filterBar"
        :filter="filter"
        @change="changeFilter"
        @open-sheet="filterOpen = true"
      />
      <AppActiveFilters
        v-model:height="activeFiltersHeight"
        :filters="activeFilters"
        :return-focus="() => filterBar?.focusTarget()"
        class="top-(--job-filters-top)"
        @remove="changeFilter({ ...filter, [$event]: null })"
      />
      <NotificationWaitingHint
        v-if="waiting"
        :count="waiting"
        :sending="sending"
        @send="sendNow"
      />
      <!-- Der Server filtert: je Filter eine eigene Liste. -->
      <NotificationJobList
        ref="list"
        :key="`${filter.state}:${filter.type}`"
        :filter="filter"
        :hold="!summary && summaryStatus !== 'error'"
        @select="openJob"
        @reset-filter="resetFilter"
      />
    </div>

    <NotificationJobFilterSheet
      v-model:open="filterOpen"
      :filter="filter"
      :count="list?.total ?? null"
      @change="changeFilter"
    />
    <NotificationJobSheet
      v-if="selected"
      :key="selected.id"
      v-model:open="jobOpen"
      :job="selected"
      :reload="updateAll"
      :return-focus="jobReturnFocus"
    />
  </div>
</template>
