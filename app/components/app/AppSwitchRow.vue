<script setup lang="ts">
/**
 * Zeile mit Schalter am Ende. Ein Tipp irgendwo auf die Zeile schaltet um. Steht im Slot ein
 * anderer Text, bleibt `label` der Name des Schalters für Screenreader.
 */
defineProps<{
  label: string
  disabled?: boolean
}>()

defineSlots<{
  /** Text der Zeile, wenn er mehr zeigt als `label`. Nur Fließelemente (`span`). */
  default?: () => unknown
}>()

const value = defineModel<boolean>({ required: true })
</script>

<template>
  <label
    class="flex min-h-11 items-center gap-3"
    :class="disabled ? 'cursor-not-allowed' : 'cursor-pointer'"
  >
    <span class="min-w-0 flex-1">
      <slot><span class="font-semibold">{{ label }}</span></slot>
    </span>
    <USwitch
      v-model="value"
      :aria-label="label"
      :disabled="disabled"
      class="shrink-0"
      :ui="{
        base: 'h-7 w-12 data-[state=unchecked]:bg-(--field-border)',
        container: 'h-7',
        thumb: [
          'size-5.5 bg-white dark:data-[state=checked]:bg-default data-[state=unchecked]:translate-x-px data-[state=checked]:translate-x-[21px]',
          'group-active/switch:w-5.5 data-[state=checked]:group-active/switch:translate-x-[21px]',
        ].join(' '),
      }"
    />
  </label>
</template>
