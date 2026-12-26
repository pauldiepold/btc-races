<script setup lang="ts">
import { atNoon, shortMonthLabel } from '~~/shared/utils/calendar-day'
import { eventDayColumn } from '~~/shared/utils/event/event-list'

/** Datumsspalte links neben einem Event: Wochentag und Tag, „Heute“ in Gelb. Breite und Abstand oben per `class`. */
const props = defineProps<{
  date: string | null
  today: Date
  /** Monat unter dem Tag, wo ihn keine Überschrift nennt. */
  showMonth?: boolean
}>()

const day = computed(() => eventDayColumn(props.date, props.today))
</script>

<template>
  <span class="shrink-0 text-center font-display">
    <!-- „Heute“ ist 4 px niedriger, die gelbe Fläche 4 px höher: So bleibt jede Zeile gleich hoch. -->
    <span
      class="-mx-1.5 block text-[13px] font-medium"
      :class="day.isToday ? 'leading-[14px] text-(--accent-text)' : 'leading-[18px] text-muted'"
    >{{ day.weekday }}</span>
    <span
      class="block text-2xl font-bold tabular-nums"
      :class="day.isToday ? 'rounded-md bg-primary leading-8 text-on-primary' : 'leading-7'"
    >{{ day.day }}</span>
    <span
      v-if="showMonth && date"
      class="block text-[13px] leading-[18px] font-medium text-muted"
    >{{ shortMonthLabel(atNoon(date)) }}</span>
  </span>
</template>
