<script setup lang="ts">
// Bestätigungsinhalt fürs Löschen: Sheet (Drawer) und Desktop-Modal teilen ihn.
defineProps<{
  /** Wessen Kommentar, wenn es sonst nirgends steht */
  subject?: string
}>()
defineEmits<{ cancel: [], confirm: [] }>()
</script>

<template>
  <div class="space-y-4 pb-2">
    <div class="space-y-1">
      <p class="font-semibold text-highlighted">
        Kommentar löschen?
      </p>
      <p
        v-if="subject"
        class="text-sm text-default"
      >
        {{ subject }}
      </p>
      <p class="text-sm text-muted">
        Im Verlauf steht danach „Kommentar gelöscht“.
      </p>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <UButton
        label="Abbrechen"
        color="neutral"
        variant="outline"
        size="lg"
        block
        @click="$emit('cancel')"
      />
      <UButton
        label="Löschen"
        color="error"
        variant="solid"
        size="lg"
        block
        @click="$emit('confirm')"
      />
    </div>
  </div>
</template>
