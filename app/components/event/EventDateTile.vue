<script setup lang="ts">
import type { EventDateTile } from '~~/shared/utils/event/event-date-block'

/**
 * Datumsblatt mit Monat und erstem Tag, ohne Datum ein Kalender. Groß neben einem Titel, klein
 * in Listen: Dort ist nur heute gelb. Immer für Screenreader ausgeblendet, das volle Datum
 * schreibt der Aufrufer als `sr-only` dazu. Nur Fließelemente (`span`), es liegt auch in Links.
 */
const props = defineProps<{
  tile: EventDateTile
  /** 40 × 40 px statt 60 px Breite */
  small?: boolean
}>()

const toneClass = computed(() => ({
  upcoming: props.small ? 'bg-(--ui-border) text-default' : 'bg-(--accent-bg-strong) text-(--accent-text)',
  today: 'bg-primary text-on-primary',
  inactive: 'bg-(--ui-border) text-(--surface-text-muted)',
})[props.tile.tone])
</script>

<template>
  <span
    aria-hidden="true"
    class="flex shrink-0 flex-col items-center justify-center rounded-md font-display"
    :class="[toneClass, small ? 'size-10' : 'w-15 pt-1.5 pb-1.75']"
  >
    <template v-if="tile.day">
      <span
        class="font-semibold"
        :class="[small ? 'text-[11px] leading-3' : 'text-[13px] leading-4', { 'text-(--surface-text-muted)': small && tile.tone === 'upcoming' }]"
      >{{ tile.month }}</span>
      <span
        class="font-bold"
        :class="small ? 'text-[19px] leading-5' : 'text-[30px] leading-8'"
      >{{ tile.day }}</span>
    </template>
    <span
      v-else
      class="grid place-items-center"
      :class="small ? '' : 'h-12'"
    >
      <UIcon
        name="i-ph-calendar-blank"
        :class="small ? 'size-5' : 'size-7'"
      />
    </span>
  </span>
</template>
