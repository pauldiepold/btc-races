<script setup lang="ts">
import type { ThreadOverrideState } from '~/composables/useThreadOverride'

const props = defineProps<{
  threadId: number | null
}>()

const { loaded, state, saving, setState, label, icon } = useThreadOverride(() => props.threadId)
await loaded

const toast = useToast()

async function choose(next: ThreadOverrideState) {
  const problem = await setState(next)
  if (problem) toast.add({ title: 'Fehler', description: problem, color: 'error' })
}

const items = computed(() => [THREAD_OVERRIDE_OPTIONS.map(option => ({
  label: option.title,
  icon: option.icon,
  disabled: state.value === option.state,
  onSelect: () => { choose(option.state) },
}))])
</script>

<template>
  <UDropdownMenu
    v-if="threadId != null"
    :items="items"
  >
    <UButton
      :icon="icon"
      :label="label"
      size="sm"
      color="neutral"
      variant="ghost"
      :loading="saving"
      trailing-icon="i-ph-caret-down"
    />
  </UDropdownMenu>
</template>
