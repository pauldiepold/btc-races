<script setup lang="ts">
import { atNoon, shortDateLabel } from '~~/shared/utils/calendar-day'

/**
 * Datum („YYYY-MM-DD“) oder Uhrzeit („HH:MM“) mit der Auswahl des Geräts, leer: ''.
 * Das echte Feld liegt durchsichtig über dem eigenen Text: Safari zeigt leere Felder sonst ohne
 * Platzhalter und fällt in der Höhe zusammen. Am Desktop erscheint es beim Ausfüllen, damit man
 * sieht, was man tippt. Alles Weitere (`min`, `disabled`, `aria-*`, `@focus`) geht an das Feld.
 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  label: string
  type: 'date' | 'time'
  /** Text, solange nichts gewählt ist. */
  placeholder: string
}>()

const value = defineModel<string>({ required: true })

const id = useId()
const isFinePointer = useFinePointer()

const text = computed(() => {
  if (!value.value) return props.placeholder
  return props.type === 'date' ? shortDateLabel(atNoon(value.value)) : value.value
})

/** Auf dem Handy öffnet der Tipp die Auswahl von selbst. Uhrzeiten tippt man am Desktop ein. */
function onClick(event: MouseEvent) {
  if (isFinePointer.value && props.type === 'date') openPicker(event.currentTarget)
}
</script>

<template>
  <div class="min-w-0">
    <label
      :for="id"
      class="mb-2 block truncate text-sm font-semibold text-muted"
    >{{ label }}</label>
    <div class="group relative h-12 rounded-md ring ring-(--field-border) ring-inset has-focus-visible:ring-2 has-focus-visible:ring-(--accent-text)">
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 flex items-center px-3 pointer-fine:group-focus-within:invisible"
        :class="value ? 'text-default' : 'text-dimmed'"
      >
        <span class="truncate">{{ text }}</span>
      </span>
      <!-- `max`: Sonst nimmt Chrome sechsstellige Jahre an. -->
      <input
        :id="id"
        v-bind="$attrs"
        :type="type"
        :value="value"
        :max="type === 'date' ? '9999-12-31' : undefined"
        class="absolute inset-0 size-full min-w-0 cursor-pointer appearance-none bg-transparent px-3 text-base opacity-0 outline-none disabled:cursor-not-allowed dark:scheme-dark pointer-fine:focus:opacity-100"
        @input="value = ($event.target as HTMLInputElement).value"
        @click="onClick"
      >
    </div>
  </div>
</template>
