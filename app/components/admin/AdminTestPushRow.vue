<script setup lang="ts">
import type { PushBroadcastStats, PushReach } from '~~/shared/types/system'
import { pushReachLabel, testPushQuestion, testPushResultLabel } from '~~/shared/utils/admin/system-status'

/** Test-Push an alle, nach einer Rückfrage mit der Zahl der Mitglieder und Geräte. */
const props = defineProps<{
  reach: PushReach
  reload: () => Promise<unknown>
}>()

const toast = useToast()

const { open, loading, problem, confirm } = useConfirmedAction({
  failedTitle: 'Test-Push hat nicht geklappt',
  run: async () => {
    const { stats } = await $fetch<{ stats: PushBroadcastStats }>('/api/admin/test-push', { method: 'POST' })
    toast.add({ title: testPushResultLabel(stats), color: stats.failed ? 'warning' : 'success' })
    // Abgelaufene Geräte sind jetzt weg.
    props.reload()
    return undefined
  },
})

const ask = () => {
  open.value = true
}
</script>

<template>
  <AppListRow
    icon="i-ph-bell-ringing"
    title="Test-Push senden"
    :description="reach.devices ? `An alle mit Push, ${pushReachLabel(reach)}` : 'Niemand hat Push an'"
    :aria-haspopup="reach.devices ? 'dialog' : undefined"
    :on-click="reach.devices ? ask : undefined"
  />
  <AppConfirm
    v-model:open="open"
    title="Test-Push an alle?"
    :description="testPushQuestion(reach)"
    confirm-label="An alle senden"
    :loading="loading"
    :cancel-disabled="loading"
    :problem="problem"
    @confirm="confirm"
  />
</template>
