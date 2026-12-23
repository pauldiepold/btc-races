<script setup lang="ts">
/** Button in der Kopfleiste: mobil nur das Icon (44 × 44 px), am Desktop mit sichtbarem Text. */
defineProps<{
  icon: string
  label: string
  to?: string
  /** Hauptaktion der Seite: gelb, mobil als Kreis von 36 px in der Tippfläche. */
  primary?: boolean
}>()

// Der Kreis ist kleiner als der Button. Fokusrahmen und Druckfarbe gehören deshalb mobil an ihn.
const PRIMARY_CLASS = [
  'text-on-primary',
  'max-lg:relative max-lg:isolate max-lg:bg-transparent max-lg:hover:bg-transparent max-lg:focus-visible:bg-transparent max-lg:focus-visible:outline-none max-lg:active:bg-transparent',
  'max-lg:before:absolute max-lg:before:inset-1 max-lg:before:-z-1 max-lg:before:rounded-full max-lg:before:bg-primary max-lg:before:outline-primary max-lg:focus-visible:before:outline-2 max-lg:focus-visible:before:outline-offset-2 max-lg:active:before:bg-primary/75',
  'lg:h-9 lg:bg-primary lg:px-3 lg:hover:bg-primary/75 lg:focus-visible:bg-primary lg:active:bg-primary/75',
]
</script>

<template>
  <UButton
    :to="to"
    :icon="icon"
    :label="label"
    color="neutral"
    variant="ghost"
    class="size-11 shrink-0 justify-center p-0 lg:size-auto lg:px-2.5 lg:py-1.5"
    :class="primary ? PRIMARY_CLASS : ''"
    :ui="{ leadingIcon: primary ? 'size-5.5 lg:size-5' : 'size-6 lg:size-5', label: 'max-lg:sr-only' }"
  />
</template>
