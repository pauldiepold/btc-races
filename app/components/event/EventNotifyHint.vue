<script setup lang="ts">
/** Wer beim Absenden benachrichtigt wird, über dem Hauptbutton. */
defineProps<{ label: string }>()
</script>

<template>
  <p class="flex gap-2 text-sm font-medium text-muted">
    <UIcon
      name="i-ph-bell"
      class="size-5 shrink-0"
    />
    {{ label }}
  </p>
</template>
