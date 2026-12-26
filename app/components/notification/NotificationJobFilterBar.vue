<script setup lang="ts">
import {
  activeNotificationJobFilters,
  NOTIFICATION_JOB_STATES,
  toggleNotificationJobFilter,
  type NotificationJobFilter,
} from '~~/shared/utils/notification/notification-job-filter'

/** „Wartet“ und „Fehlgeschlagen“ und der Weg zu allen Filtern, siehe `AppFilterBar`. */
defineProps<{ filter: NotificationJobFilter }>()

defineEmits<{ change: [filter: NotificationJobFilter], openSheet: [] }>()

const filterButton = useTemplateRef('filterButton')
defineExpose({
  /** Ziel für den Fokus, wenn der letzte Filter entfernt ist. */
  focusTarget: () => filterButton.value?.$el as HTMLElement | undefined,
})
</script>

<template>
  <AppFilterBar
    :options="NOTIFICATION_JOB_STATES"
    options-label="Stand"
    :selected="filter.state"
    @toggle="$emit('change', toggleNotificationJobFilter(filter, 'state', $event))"
  >
    <AppFilterButton
      ref="filterButton"
      label="Alle Filter"
      :count="activeNotificationJobFilters(filter).length"
      @click="$emit('openSheet')"
    />
  </AppFilterBar>
</template>
