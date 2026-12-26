<script setup lang="ts">
import type { ActionLine } from '~~/shared/utils/admin/system-status'

/** Zeile mit Button rechts. Ergebnis oder Fehler stehen darunter (`useRowAction`), Weiteres im Slot. */
defineProps<{
  icon: string
  title: string
  description: string
  /** Text des Buttons */
  action: string
  loading?: boolean
  disabled?: boolean
  lines: ActionLine[]
}>()

defineEmits<{ action: [] }>()

defineSlots<{ default?: () => unknown }>()

const LINE_CLASSES = {
  success: 'text-(--status-positive)',
  warning: 'text-warning',
  error: 'text-(--status-negative)',
} as const
const LINE_ICONS = {
  success: 'i-ph-check-circle-fill',
  warning: 'i-ph-warning-fill',
  error: 'i-ph-warning-circle-fill',
} as const

const button = useTemplateRef('button')

/** Für den Fokus, wenn der Auslöser einer Rückfrage verschwindet. */
defineExpose({ focusTarget: () => button.value?.$el as HTMLElement | undefined })
</script>

<template>
  <AppListRow
    role="group"
    :aria-label="title"
    :icon="icon"
    :title="title"
    :description="description"
    align-top
  >
    <!-- Immer da, damit Screenreader ein neues Ergebnis vorlesen. -->
    <span
      role="status"
      class="block"
    >
      <span
        v-for="line in lines"
        :key="line.text"
        :data-line="line.kind"
        class="mt-1 flex items-start gap-1.5 text-sm font-semibold"
        :class="LINE_CLASSES[line.kind]"
      >
        <UIcon
          :name="LINE_ICONS[line.kind]"
          class="mt-0.5 size-4 shrink-0"
        />
        <span class="min-w-0">{{ line.text }}</span>
      </span>
    </span>
    <slot />
    <template #trailing>
      <UButton
        ref="button"
        :label="action"
        :aria-label="`${action}, ${title}`"
        :loading="loading"
        :disabled="disabled"
        color="neutral"
        variant="outline"
        class="relative h-9 shrink-0 bg-transparent font-semibold after:absolute after:-inset-1"
        @click="$emit('action')"
      />
    </template>
  </AppListRow>
</template>
