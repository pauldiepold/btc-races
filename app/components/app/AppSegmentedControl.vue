<script setup lang="ts" generic="T extends string">
/**
 * Umschalter: wenige Möglichkeiten nebeneinander, eine davon ist gewählt. Mit `null` ist es keine,
 * etwa solange der Server die Auswahl nicht kennt. Von außen lassen sich die Felder über
 * `*:` anpassen (`*:flex-1` für gleich breite) und über `data-value` finden.
 */
defineProps<{
  /** Name der Gruppe für Screenreader. */
  label: string
  options: readonly { value: T, label: string, icon?: string }[]
}>()

const value = defineModel<T | null>({ required: true })

const name = useId()
</script>

<template>
  <div
    role="radiogroup"
    :aria-label="label"
    class="flex rounded-md bg-accented p-0.75 dark:bg-muted"
  >
    <label
      v-for="option in options"
      :key="option.value"
      :data-value="option.value"
      class="relative flex h-9.5 grow cursor-pointer items-center justify-center gap-1.5 rounded-sm px-2 text-sm font-semibold text-muted transition-colors hover:text-default has-checked:bg-(--selected-bg) has-checked:text-default has-checked:shadow-(--selected-shadow) has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-primary"
    >
      <!-- `autocomplete`: Firefox stellt sonst beim Neuladen eine alte Auswahl her. -->
      <input
        v-model="value"
        type="radio"
        class="sr-only"
        autocomplete="off"
        :name="name"
        :value="option.value"
      >
      <UIcon
        v-if="option.icon"
        :name="option.icon"
        class="size-4.5 shrink-0"
      />
      {{ option.label }}
    </label>
  </div>
</template>
