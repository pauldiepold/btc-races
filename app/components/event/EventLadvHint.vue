<script setup lang="ts">
/** Wert aus LADV unter einem Feld, das davon abweicht. „Übernehmen“ setzt ihn nur im Formular. */
defineProps<{
  /** Name des Felds, für Screenreader. */
  field: string
  value: string
  disabled?: boolean
}>()

defineEmits<{ apply: [] }>()
</script>

<template>
  <div class="relative flex min-h-11 items-center justify-between gap-3 text-sm">
    <span class="min-w-0 text-muted wrap-anywhere">
      LADV: <span class="font-semibold text-default">{{ value }}</span>
    </span>
    <UButton
      label="Übernehmen"
      :aria-label="`Übernehmen: ${field} aus LADV`"
      color="neutral"
      variant="link"
      :disabled="disabled"
      class="h-11 shrink-0 px-0 text-sm font-bold text-default"
      @click="$emit('apply')"
    />
  </div>
</template>
