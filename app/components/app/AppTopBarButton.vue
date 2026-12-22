<script setup lang="ts">
/** Button in der Kopfleiste: mobil nur das Icon (44 × 44 px), am Desktop mit sichtbarem Text. */
defineProps<{
  icon: string
  label: string
  to?: string
  /** Hauptaktion der Seite: am Desktop gelb. */
  primary?: boolean
}>()
</script>

<template>
  <UButton
    :to="to"
    :icon="icon"
    :label="label"
    color="neutral"
    variant="ghost"
    class="size-11 shrink-0 justify-center p-0 lg:size-auto lg:px-2.5 lg:py-1.5"
    :class="primary ? 'lg:h-9 lg:bg-primary lg:px-3 lg:text-on-primary lg:hover:bg-primary/75 lg:focus-visible:bg-primary lg:active:bg-primary/75' : ''"
    :ui="{ leadingIcon: 'size-6 lg:size-5', label: 'max-lg:sr-only' }"
  />
</template>
