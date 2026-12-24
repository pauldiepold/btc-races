<script setup lang="ts">
import { atNoon, shortDateLabel } from '~~/shared/utils/calendar-day'

/**
 * Datum („YYYY-MM-DD“, leer: '') als Zeile. Ein Tipp öffnet die Auswahl des Geräts. iOS macht das
 * nur, wenn er das echte Feld trifft: Es liegt durchsichtig über der ganzen Zeile.
 */
defineOptions({ inheritAttrs: false })

defineProps<{
  title: string
  /** Text, solange nichts gewählt ist. */
  placeholder: string
}>()

const value = defineModel<string>({ required: true })

const isFinePointer = useFinePointer()
</script>

<template>
  <AppListRow
    :title="title"
    class="px-0! has-focus-visible:outline-2 has-focus-visible:outline-primary"
  >
    <template #trailing>
      <span
        aria-hidden="true"
        class="shrink-0 text-[15px]"
        :class="value ? 'text-default' : 'text-muted'"
      >{{ value ? shortDateLabel(atNoon(value)) : placeholder }}</span>
      <UIcon
        name="i-ph-caret-right"
        class="size-[18px] shrink-0 text-muted"
      />
      <input
        type="date"
        max="9999-12-31"
        :aria-label="title"
        v-bind="$attrs"
        :value="value"
        class="absolute inset-0 size-full min-w-0 cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed dark:scheme-dark"
        @input="value = ($event.target as HTMLInputElement).value"
        @click="isFinePointer && openPicker($event.currentTarget)"
      >
    </template>
  </AppListRow>
</template>
