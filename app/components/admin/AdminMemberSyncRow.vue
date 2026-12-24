<script setup lang="ts">
import type { SyncMembersResult, SystemStatus } from '~~/shared/types/system'
import { memberCountLabel } from '~~/shared/utils/member-list'
import { memberSyncLines, missingMembersLabel } from '~~/shared/utils/system-status'

/** Campai-Sync. Hat die Notbremse gegriffen, können Superuser sie nach einer Rückfrage übergehen. */
const props = defineProps<{
  description: string
  /** So viele fehlende Mitglieder hat die Notbremse aktiv gelassen, siehe `SystemStatus`. */
  missingMembers: number
  isSuperuser: boolean
  change: (changes: Partial<SystemStatus>) => void
  reload: () => Promise<unknown>
}>()

async function sync(confirmedDeactivations?: number) {
  try {
    const result = await $fetch<SyncMembersResult>('/api/admin/sync-members', { method: 'POST', body: { confirmedDeactivations } })
    if (result.status !== 'empty') props.change({ missingMembers: result.stats.notDeactivated })
    return result
  }
  finally {
    // Auch nach einem Fehler: Ein Teil kann schon geändert sein.
    props.reload()
  }
}

const { loading, lines: resultLines, start } = useRowAction(async () => memberSyncLines(await sync()))

const lines = computed(() => props.missingMembers
  ? [...resultLines.value, { kind: 'warning' as const, text: missingMembersLabel(props.missingMembers) }]
  : resultLines.value)
const failed = computed(() => resultLines.value.some(line => line.kind === 'error'))

// ─── Notbremse übergehen ──────────────────────────────────────────────────────
/** Steht fest, solange die Rückfrage offen ist: Genau diese Zahl wird bestätigt. */
const askedCount = ref(0)

const { open, loading: deactivating, problem, confirm } = useConfirmedAction({
  failedTitle: 'Campai-Sync hat nicht geklappt',
  run: async () => {
    const result = await sync(askedCount.value)
    resultLines.value = memberSyncLines(result)
    if (result.status !== 'braked') return
    askedCount.value = result.stats.notDeactivated
    return 'Inzwischen fehlen mehr Mitglieder. Es wurde noch niemand deaktiviert.'
  },
})

function ask() {
  askedCount.value = props.missingMembers
  open.value = true
}

const row = useTemplateRef('row')
const overrideButton = useTemplateRef('overrideButton')
/** Nach dem Deaktivieren ist der Auslöser weg. */
const returnFocus = () => (overrideButton.value?.$el as HTMLElement | undefined) ?? row.value?.focusTarget()
</script>

<template>
  <AdminActionRow
    ref="row"
    icon="i-ph-users"
    title="Campai-Sync"
    :description="description"
    :action="failed ? 'Nochmal' : 'Sync starten'"
    :loading="loading"
    :disabled="deactivating"
    :lines="lines"
    @action="start"
  >
    <UButton
      v-if="missingMembers && isSuperuser"
      ref="overrideButton"
      label="Trotzdem deaktivieren"
      aria-haspopup="dialog"
      :disabled="loading || deactivating"
      color="neutral"
      variant="outline"
      class="relative mt-2.5 h-9 bg-transparent font-semibold after:absolute after:-inset-1"
      @click="ask"
    />
  </AdminActionRow>
  <AppConfirm
    v-model:open="open"
    :title="`${memberCountLabel(askedCount)} deaktivieren?`"
    description="Wer in Campai fehlt, kann sich danach nicht mehr einloggen und bekommt keine Nachrichten. Mach das nur, wenn wirklich so viele ausgetreten sind."
    confirm-label="Deaktivieren"
    destructive
    :loading="deactivating"
    :cancel-disabled="deactivating"
    :problem="problem"
    :return-focus="returnFocus"
    @confirm="confirm"
  />
</template>
