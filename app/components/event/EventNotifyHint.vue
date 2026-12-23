<script setup lang="ts">
/** Wer beim Absenden benachrichtigt wird, über dem Hauptbutton. */
defineProps<{
  label: string
  /** Die Nachricht ist nicht selbstverständlich, etwa bei einer Änderung: in der Warnfarbe. */
  highlight?: boolean
  /** Es geht keine Nachricht raus: durchgestrichene Glocke. */
  muted?: boolean
}>()
</script>

<template>
  <span
    class="flex gap-2 text-sm"
    :class="[
      highlight || muted ? 'font-semibold' : 'font-medium',
      highlight ? 'text-(--status-tentative)' : 'text-muted',
    ]"
  >
    <UIcon
      :name="muted ? 'i-ph-bell-slash' : 'i-ph-bell'"
      class="size-5 shrink-0"
    />
    {{ label }}
  </span>
</template>
