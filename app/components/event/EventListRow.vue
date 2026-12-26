<script setup lang="ts">
import type { EventListEntry } from '~~/shared/types/events'
import { eventRowDetails } from '~~/shared/utils/event/event-list'

/** Event in der Liste, mit Priorität, Einordnung und Zahl der Zusagen. */
const props = defineProps<{
  event: EventListEntry
  today: Date
  /** Trennlinie zur nächsten Zeile */
  divider: boolean
}>()

const classification = computed(() => {
  const { raceType, championshipType, isWrc } = props.event
  return [
    raceType && eventRaceTypeLabels[raceType],
    championshipType && championshipType !== 'none' && eventChampionshipLabels[championshipType],
    isWrc && 'WRC',
  ].filter(label => !!label) as string[]
})

const ownStatus = computed(() => 'ownRegistrationStatus' in props.event ? props.event.ownRegistrationStatus : null)
const details = computed(() => eventRowDetails(props.event, classification.value, ownStatus.value, props.today))
</script>

<template>
  <EventRowBase
    :event="event"
    :today="today"
    :status="ownStatus"
    :details="details"
    :divider="divider"
  >
    <template #aside>
      <span
        role="img"
        :aria-label="`${event.participantCount} angemeldet`"
        class="inline-flex shrink-0 items-center gap-1 font-display font-medium"
      >
        <UIcon
          name="i-ph-users"
          class="size-4"
        />
        {{ event.participantCount }}
      </span>
    </template>
    <template
      v-if="event.priority"
      #badge
    >
      <EventPriorityBadge :priority="event.priority" />
    </template>
  </EventRowBase>
</template>
