<script setup lang="ts" generic="T extends string">
/**
 * Ein Filter im Filter-Sheet: Überschrift, darunter seine Werte als Buttons. Höchstens einer ist
 * gewählt; was ein zweiter Tipp bewirkt, entscheidet der Aufrufer. Bis vier Werte füllen eine
 * Zeile, mehr brechen um.
 */
const props = defineProps<{
  title: string
  options: readonly { value: T, label: string }[]
  selected: T | null
}>()

defineEmits<{
  /** Tipp auf einen Wert, auch auf den gewählten. */
  toggle: [value: T]
}>()

const id = useId()
const wraps = computed(() => props.options.length > 4)
</script>

<template>
  <div
    role="group"
    :aria-labelledby="id"
  >
    <p
      :id="id"
      class="mb-2 text-sm font-semibold text-muted"
    >
      {{ title }}
    </p>
    <div
      class="flex gap-2"
      :class="{ 'flex-wrap': wraps }"
    >
      <!-- Vier Werte passen bei 360 px nur nebeneinander, wenn jeder so breit ist wie sein Text. -->
      <UButton
        v-for="option in options"
        :key="option.value"
        :label="option.label"
        :aria-pressed="selected === option.value"
        color="neutral"
        variant="outline"
        class="h-11 justify-center text-base font-semibold"
        :class="[
          wraps ? 'px-3' : options.length > 3 ? 'flex-auto px-2' : 'min-w-0 flex-1',
          selected === option.value
            ? 'bg-(--accent-bg) text-(--accent-text) ring-primary hover:bg-(--accent-bg) active:bg-(--accent-bg)'
            : 'bg-transparent',
        ]"
        @click="$emit('toggle', option.value)"
      />
    </div>
  </div>
</template>
