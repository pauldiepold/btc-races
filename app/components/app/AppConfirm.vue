<script setup lang="ts">
/**
 * Rückfrage vor einem Schritt, der sich nicht einfach zurücknehmen lässt. Optionaler
 * Inhalt (z. B. ein Eingabefeld) im Standard-Slot.
 *
 * Nach `confirm` schließt der Aufrufer selbst, bei asynchronen Aktionen erst, wenn sie
 * fertig sind; so lange `loading` setzen. Abbrechen und Zurück schließen nur die
 * Rückfrage, eine laufende Aktion halten sie nicht an. Kann der Aufrufer sie anhalten,
 * achtet er selbst auf `open` und setzt `cancelDisabled`, sobald es dafür zu spät ist.
 */
const {
  title,
  description,
  confirmLabel,
  cancelLabel = 'Abbrechen',
  destructive = false,
  loading = false,
  cancelDisabled = false,
  problem = undefined,
  returnFocus = undefined,
} = defineProps<{
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  /** Bestätigen in Rot statt in der Primärfarbe. */
  destructive?: boolean
  loading?: boolean
  cancelDisabled?: boolean
  /** Warum es nicht geklappt hat. Die Rückfrage bleibt dafür offen. */
  problem?: string
  /** Siehe `AppSheet`. */
  returnFocus?: () => HTMLElement | null | undefined
}>()

defineEmits<{ confirm: [] }>()

const open = defineModel<boolean>('open', { default: false })
</script>

<template>
  <AppSheet
    v-model:open="open"
    :title="title"
    :description="description"
    :return-focus="returnFocus"
  >
    <template
      v-if="$slots.default || problem"
      #default
    >
      <slot />
      <p
        v-if="problem"
        role="alert"
        class="mt-2 text-sm font-medium text-(--status-negative)"
      >
        {{ problem }}
      </p>
    </template>
    <template #footer>
      <UButton
        :label="confirmLabel"
        :loading="loading"
        :color="destructive ? 'error' : 'primary'"
        :variant="destructive ? 'soft' : 'solid'"
        block
        class="h-12 text-base font-bold"
        @click="$emit('confirm')"
      />
      <UButton
        :label="cancelLabel"
        :disabled="cancelDisabled"
        color="neutral"
        variant="outline"
        block
        class="h-12 bg-transparent text-base font-bold"
        @click="open = false"
      />
    </template>
  </AppSheet>
</template>
