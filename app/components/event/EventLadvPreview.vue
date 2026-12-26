<script setup lang="ts">
import type { LadvPreview } from '~~/shared/types/ladv'
import { eventRowDetails } from '~~/shared/utils/event/event-list'

/** Wettkampf aus LADV vor dem Import, wie eine Zeile der Event-Liste. */
const props = defineProps<{
  /** `null`, solange er lädt. */
  preview: LadvPreview | null
  today: Date
}>()

const event = computed(() => props.preview && {
  ...props.preview,
  type: 'ladv' as const,
  // LADV nennt nur einen Tag.
  endDate: null,
  // Wann abgesagt wurde, sagt LADV nicht. Die Zeile zeigt nur, dass es so ist.
  cancelledAt: props.preview.isCancelled ? props.today : null,
})

const details = computed(() => event.value
  ? eventRowDetails(
      event.value,
      [eventRaceTypeLabels[event.value.raceType]!, ...(event.value.isWrc ? ['WRC'] : [])],
      null,
      props.today,
    )
  : [])
</script>

<template>
  <!-- Linien über die volle Breite, die Zeile bringt den Rand selbst mit. -->
  <div class="-mr-[max(1rem,env(safe-area-inset-right))] -ml-[max(1rem,env(safe-area-inset-left))] border-y border-accented py-px">
    <EventRowBase
      v-if="event"
      :event="event"
      :today="today"
      :status="null"
      :details="details"
      :divider="false"
      show-month
    />
    <div
      v-else
      role="status"
      aria-label="Ausschreibung wird geladen"
      class="flex h-[99px] gap-3.5 pt-4 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]"
    >
      <USkeleton class="h-11 w-[34px] shrink-0 rounded-sm" />
      <div class="min-w-0 flex-1 pt-1">
        <USkeleton class="h-4 w-3/4 rounded-sm" />
        <USkeleton class="mt-3 h-3 w-11/12 rounded-sm" />
        <USkeleton class="mt-2.5 h-3 w-3/5 rounded-sm" />
      </div>
    </div>
  </div>
</template>
