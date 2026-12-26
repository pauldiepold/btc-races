<script setup lang="ts">
import { isAnnouncementRoom, ROOMS } from '~~/shared/utils/threads/rooms'
import { toggleThreadRoom, type ThreadFilter } from '~~/shared/utils/threads/thread-filter'

/** Filter der Beiträge-Liste nach Raum und am Desktop die Suche, siehe `AppFilterBar`. */
const props = defineProps<{ filter: ThreadFilter }>()

defineEmits<{ change: [filter: ThreadFilter] }>()

const rooms = computed(() => ROOMS.map(({ slug, title }) => isAnnouncementRoom(slug)
  ? { value: slug, label: title, icon: props.filter.room === slug ? 'i-ph-megaphone-fill' : 'i-ph-megaphone', iconOnly: true }
  : { value: slug, label: title }))
</script>

<template>
  <AppFilterBar
    :options="rooms"
    options-label="Raum"
    :selected="filter.room"
    :search="filter.search"
    search-label="Beiträge suchen"
    search-placeholder="Beiträge suchen"
    @toggle="$emit('change', toggleThreadRoom(filter, $event))"
    @update:search="$emit('change', { ...filter, search: $event })"
  />
</template>
