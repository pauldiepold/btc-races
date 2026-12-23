<script setup lang="ts">
import type { EventBasics } from '~~/shared/types/events'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import { eventDateBlock } from '~~/shared/utils/event-date-block'
import { formatEventSchedule } from '~~/shared/utils/events'

const props = defineProps<{
  event: EventBasics
  /** Aus `useToday`, für Datumsblatt und Abstand */
  today: Date
}>()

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

const dateBlock = computed(() => eventDateBlock(props.event, props.today))
const sheetClass = computed(() => ({
  upcoming: 'bg-(--accent-bg-strong) text-(--accent-text)',
  today: 'bg-primary text-on-primary',
  inactive: 'bg-(--ui-border) text-(--surface-text-muted)',
})[dateBlock.value.tone])

// Zum Vorlesen das volle Datum in einem Stück statt Blatt und Zeilen.
const schedule = computed(() => formatEventSchedule(props.event) ?? 'Termin offen')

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
      class="mt-2.5 text-[32px] leading-[1.1] tracking-[-0.025em] wrap-break-word text-default"
      :class="{ 'hyphens-auto': hasLongWord, 'line-through': event.cancelledAt }"
    >
      {{ event.name }}
    </h1>
    <div class="relative mt-4">
      <p class="sr-only">
        {{ schedule }}
      </p>
      <div
        aria-hidden="true"
        class="flex items-center gap-3.5"
      >
        <div
          class="w-15 shrink-0 rounded-md pt-1.5 pb-[7px] text-center font-display"
          :class="sheetClass"
        >
          <template v-if="dateBlock.day">
            <div class="text-[13px] leading-4 font-semibold">
              {{ dateBlock.month }}
            </div>
            <div class="text-[30px] leading-8 font-bold">
              {{ dateBlock.day }}
            </div>
          </template>
          <div
            v-else
            class="grid h-12 place-items-center"
          >
            <UIcon
              name="i-ph-calendar-blank"
              class="size-7"
            />
          </div>
        </div>
        <div class="min-w-0">
          <p
            class="font-display text-[21px] leading-[27px] font-bold"
            :class="{ 'text-muted': event.cancelledAt }"
          >
            {{ dateBlock.title }}
          </p>
          <p
            v-if="dateBlock.subtitle"
            class="mt-px text-[15px] leading-[21px] font-medium text-muted"
          >
            {{ dateBlock.subtitle }}
          </p>
        </div>
      </div>
    </div>
  </header>
</template>
