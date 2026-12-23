<script setup lang="ts">
import { ROOMS } from '~~/shared/utils/rooms'
import { toggleThreadRoom, type ThreadFilter } from '~~/shared/utils/thread-filter'

/** Filter der Beiträge-Liste nach Raum, siehe `AppFilterBar`. */
const props = defineProps<{ filter: ThreadFilter }>()

defineEmits<{ change: [filter: ThreadFilter] }>()

const rooms = computed(() => ROOMS.map(({ slug, title }) => slug === 'announcements'
  ? { value: slug, label: title, icon: props.filter.room === slug ? 'i-ph-megaphone-fill' : 'i-ph-megaphone', iconOnly: true }
  : { value: slug, label: title }))
</script>

<template>
  <AppFilterBar
    :options="rooms"
    options-label="Raum"
    :selected="filter.room"
    @toggle="$emit('change', toggleThreadRoom(filter, $event))"
  />
</template>
