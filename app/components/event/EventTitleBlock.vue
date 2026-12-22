<script setup lang="ts">
import type { EventBasics } from '~~/shared/types/events'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import { formatEventSchedule } from '~~/shared/utils/events'

const props = defineProps<{ event: EventBasics }>()

// Für die Kopfleiste: Sie zeigt den Namen, sobald dieses Element weggescrollt ist.
const titleElement = useTemplateRef<HTMLElement>('title')
defineExpose({ titleElement })

const classification = computed(() => {
  const { type, raceType, isWrc, championshipType } = props.event
  const caps = eventTypeCapabilities[type]
  return [
    eventCategoryLabels[caps.category],
    caps.hasLadvStandManagement && 'LADV',
    raceType && eventRaceTypeLabels[raceType],
    isWrc && 'WRC',
    championshipType && championshipType !== 'none' && eventChampionshipLabels[championshipType],
  ].filter(Boolean).join(' · ')
})

const schedule = computed(() => formatEventSchedule(props.event))

// Trennen nur, wenn ein Wort bei 360 px allein nicht in die Zeile passt.
const hasLongWord = computed(() => props.event.name.split(/\s+/).some(word => word.length > 18))
</script>

<template>
  <header class="px-4 pt-2">
    <div class="flex items-center gap-2.5 text-sm font-medium text-muted">
      <EventPriorityBadge
        :priority="event.priority"
        variant="solid"
      />
      <span>{{ classification }}</span>
    </div>
    <h1
      ref="title"
      class="mt-2.5 text-[30px] leading-[1.15] tracking-[-0.025em] wrap-break-word text-default"
      :class="{ 'hyphens-auto': hasLongWord }"
    >
      {{ event.name }}
    </h1>
    <p
      v-if="schedule"
      class="mt-2 font-display text-lg leading-[1.35] font-semibold"
    >
      {{ schedule }}
    </p>
  </header>
</template>
