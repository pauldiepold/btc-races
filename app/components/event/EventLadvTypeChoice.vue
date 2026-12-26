<script setup lang="ts">
import type { LadvEventType } from '~~/shared/utils/ladv/ladv-import'

/** „Wie wird gemeldet?“ beim Import aus LADV. */
defineProps<{ disabled?: boolean }>()

const value = defineModel<LadvEventType | null>({ required: true })

const id = useId()

const options = [
  {
    value: 'ladv',
    label: 'Über LADV',
    description: 'Der Normalfall: Mitglieder wählen in der App ihre Disziplinen, die Coaches melden sie bei LADV.',
  },
  {
    value: 'ladv_external',
    label: 'Direkt beim Veranstalter',
    description: 'Wenn die Ausschreibung einen anderen Meldeweg nennt, etwa E-Mail oder Formular. Alle melden sich dort selbst an, in der App steht nur, wer startet.',
  },
] as const
</script>

<template>
  <div
    role="radiogroup"
    :aria-labelledby="`${id}-title`"
  >
    <p
      :id="`${id}-title`"
      class="mb-2 text-sm font-semibold text-muted"
    >
      Wie wird gemeldet?
    </p>
    <div class="flex flex-col gap-2">
      <label
        v-for="option in options"
        :key="option.value"
        class="relative block rounded-md p-3 ring ring-inset has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
        :class="[
          value === option.value ? 'bg-(--accent-bg) ring-primary' : 'ring-(--field-border)',
          disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        ]"
      >
        <input
          v-model="value"
          type="radio"
          :name="id"
          :value="option.value"
          :disabled="disabled"
          :aria-labelledby="`${id}-${option.value}`"
          :aria-describedby="`${id}-${option.value}-description`"
          class="absolute inset-0 size-full cursor-[inherit] appearance-none opacity-0"
        >
        <span
          class="flex items-center gap-2 font-semibold"
          :class="value === option.value ? 'text-(--accent-text)' : 'text-default'"
        >
          <span
            :id="`${id}-${option.value}`"
            class="min-w-0 flex-1"
          >{{ option.label }}</span>
          <UIcon
            v-if="value === option.value"
            name="i-ph-check"
            class="size-5 shrink-0"
          />
        </span>
        <span
          :id="`${id}-${option.value}-description`"
          class="mt-0.5 block text-sm"
          :class="value === option.value ? 'text-default' : 'text-muted'"
        >{{ option.description }}</span>
      </label>
    </div>
  </div>
</template>
