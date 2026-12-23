<script setup lang="ts">
/** Meldung anstelle einer Liste: leer, nichts gefunden oder nicht geladen. Buttons in den Slot. */
defineProps<{
  icon: string
  title: string
  description?: string
}>()

defineSlots<{ default?: () => unknown }>()
</script>

<template>
  <div class="flex flex-col items-center gap-3 px-8 py-18 text-center">
    <UIcon
      :name="icon"
      class="size-10 text-muted"
    />
    <div>
      <p class="font-semibold">
        {{ title }}
      </p>
      <p
        v-if="description"
        class="mt-0.5 text-sm text-muted"
      >
        {{ description }}
      </p>
    </div>
    <slot />
  </div>
</template>
