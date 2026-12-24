<script setup lang="ts">
import type { SyncLadvEventsResult } from '~~/shared/types/system'
import { ladvSyncLines } from '~~/shared/utils/system-status'

/** LADV-Sync aller kommenden Wettkämpfe. */
const props = defineProps<{
  description: string
  reload: () => Promise<unknown>
}>()

const { loading, lines, start } = useRowAction(async () => {
  try {
    return ladvSyncLines(await $fetch<SyncLadvEventsResult>('/api/admin/sync-ladv-events', { method: 'POST' }))
  }
  finally {
    // Auch nach einem Fehler: Ein Teil kann schon geändert sein.
    refreshEventLists()
    props.reload()
  }
})
const failed = computed(() => lines.value.some(line => line.kind === 'error'))
</script>

<template>
  <AdminActionRow
    icon="i-ph-trophy"
    title="LADV-Sync"
    :description="description"
    :action="failed ? 'Nochmal' : 'Sync starten'"
    :loading="loading"
    :lines="lines"
    @action="start"
  />
</template>
