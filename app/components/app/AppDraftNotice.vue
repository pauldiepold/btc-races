<script setup lang="ts">
/** Zeile über den Feldern eines wiederhergestellten Entwurfs. */
defineProps<{
  /** Von wann er ist. */
  label: string
  /** Etwa, dass sich der gespeicherte Stand seitdem geändert hat. */
  warning?: string
  disabled?: boolean
}>()

const emit = defineEmits<{ discard: [] }>()
</script>

<template>
  <div class="-my-2 flex min-h-11 items-center justify-between gap-3 text-sm">
    <div>
      <p class="text-muted">
        {{ label }}
      </p>
      <p
        v-if="warning"
        role="status"
        class="font-semibold text-(--status-tentative)"
      >
        {{ warning }}
      </p>
    </div>
    <UButton
      label="Verwerfen"
      aria-label="Entwurf verwerfen"
      color="neutral"
      variant="link"
      :disabled="disabled"
      class="h-11 shrink-0 px-0 text-sm font-bold text-default"
      @click="emit('discard')"
    />
  </div>
</template>
