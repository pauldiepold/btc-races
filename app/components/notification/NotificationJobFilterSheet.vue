<script setup lang="ts">
import {
  emptyNotificationJobFilter,
  NOTIFICATION_JOB_FILTERS,
  toggleNotificationJobFilter,
  type NotificationJobFilter,
} from '~~/shared/utils/notification/notification-job-filter'

/** Alle Filter der Seite „Versand“. Jede Änderung wirkt sofort auf die Liste dahinter. */
const props = defineProps<{
  filter: NotificationJobFilter
  /** So viele passen insgesamt, `null`, solange sie laden. */
  count: number | null
}>()

defineEmits<{ change: [filter: NotificationJobFilter] }>()

const open = defineModel<boolean>('open', { required: true })

const countLabel = computed(() => {
  if (props.count === null) return 'Anzeigen'
  return props.count ? `${props.count} anzeigen` : 'Nichts gefunden'
})
</script>

<template>
  <AppSheet
    v-model:open="open"
    title="Filter"
  >
    <div class="mt-1 mb-2.5 flex flex-col gap-5">
      <AppFilterGroup
        v-for="{ key, title, options } in NOTIFICATION_JOB_FILTERS"
        :key="key"
        :title="title"
        :options="options"
        :selected="filter[key]"
        @toggle="$emit('change', toggleNotificationJobFilter(filter, key, $event))"
      />
    </div>

    <template #footer>
      <div class="flex gap-2">
        <UButton
          label="Zurücksetzen"
          color="neutral"
          variant="ghost"
          class="h-12 shrink-0 px-2 text-base font-bold"
          @click="$emit('change', emptyNotificationJobFilter)"
        />
        <UButton
          :label="countLabel"
          block
          class="h-12 min-w-0 flex-1 px-2 text-base font-bold"
          @click="open = false"
        />
      </div>
    </template>
  </AppSheet>
</template>
