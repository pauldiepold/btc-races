<script setup lang="ts">
const props = defineProps<{
  threadId: number | null
}>()

const { loaded, state, saving, setState, label, icon } = useThreadOverride(() => props.threadId)
await loaded

const items = computed(() => [[
  {
    label: 'Automatisch (Standard)',
    icon: 'i-ph-bell',
    disabled: state.value === null,
    onSelect: () => setState(null),
  },
  {
    label: 'Folgen',
    icon: 'i-ph-bell-ringing',
    disabled: state.value === 'following',
    onSelect: () => setState('following'),
  },
  {
    label: 'Stummschalten',
    icon: 'i-ph-bell-slash',
    disabled: state.value === 'muted',
    onSelect: () => setState('muted'),
  },
]])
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
