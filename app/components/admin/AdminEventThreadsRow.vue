<script setup lang="ts">
import { createdThreadsLabel, eventsWithoutThreadLabel } from '~~/shared/utils/system-status'

/** Einmalig nach dem Release: Kommentarbereiche für Events, die es davor schon gab. */
defineProps<{
  /** Events ohne Kommentarbereich */
  count: number
}>()

const emit = defineEmits<{ done: [] }>()

const { loading, lines, start } = useRowAction(async () => {
  const { created } = await $fetch<{ created: number }>('/api/superuser/backfill-event-threads', { method: 'POST' })
  emit('done')
  return [{ kind: 'success', text: createdThreadsLabel(created) }]
})
const failed = computed(() => lines.value.some(line => line.kind === 'error'))
</script>

<template>
  <AdminActionRow
    icon="i-ph-chat-circle"
    title="Kommentare für Events"
    :description="eventsWithoutThreadLabel(count)"
    :action="!count ? 'Angelegt' : failed ? 'Nochmal' : 'Anlegen'"
    :loading="loading"
    :disabled="!count"
    :lines="lines"
    @action="start"
  />
</template>
