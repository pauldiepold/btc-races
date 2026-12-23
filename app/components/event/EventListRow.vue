<script setup lang="ts">
import type { EventListEntry } from '~~/shared/types/events'
import { eventDayColumn, eventRowDetails, shortEventLocation, type EventRowDetail } from '~~/shared/utils/event-list'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import type { RegistrationStatus } from '~~/shared/utils/registration'

/**
 * Event in der Liste. Die ganze Zeile ist ein Link, daher nur Fließelemente (`span`).
 * Sie ist `relative` wegen des `sr-only`-Texts: Ohne diesen Bezug wirkt `overflow-anchor: none`
 * am Dokument nicht mehr, und die Liste verrutscht beim Filtern (`change` in `useEventFilter`).
 * Ändern sich Höhen, `EventListSkeleton` nachziehen.
 */
const props = defineProps<{
  event: EventListEntry
  today: Date
  /** Trennlinie zur nächsten Zeile, sie beginnt am Text. */
  divider: boolean
}>()

const STATUS_ICONS: Record<RegistrationStatus, { icon: string, label: string, class: string }> = {
  registered: { icon: 'i-ph-check-circle-fill', label: 'Angemeldet', class: 'text-(--status-positive)' },
  yes: { icon: 'i-ph-check-circle-fill', label: 'Dabei', class: 'text-(--status-positive)' },
  maybe: { icon: 'i-ph-question-fill', label: 'Vielleicht', class: 'text-muted' },
  canceled: { icon: 'i-ph-x-circle-fill', label: 'Abgemeldet', class: 'text-muted' },
  no: { icon: 'i-ph-x-circle-fill', label: 'Nicht dabei', class: 'text-muted' },
}

const DETAIL_CLASSES: Record<EventRowDetail['tone'], string> = {
  muted: '',
  negative: 'font-semibold text-(--status-negative)',
  warning: 'font-semibold text-(--status-tentative)',
  strong: 'font-semibold text-default',
}

const category = computed(() => eventTypeCapabilities[props.event.type].category)
const day = computed(() => eventDayColumn(props.event.date, props.today))

const location = computed(() => shortEventLocation(props.event.location))

const classification = computed(() => {
  const { raceType, championshipType, isWrc } = props.event
  return [
    raceType && eventRaceTypeLabels[raceType],
    championshipType && championshipType !== 'none' && eventChampionshipLabels[championshipType],
    isWrc && 'WRC',
  ].filter(label => !!label) as string[]
})

const ownStatus = computed(() => 'ownRegistrationStatus' in props.event ? props.event.ownRegistrationStatus : null)
const statusIcon = computed(() => !props.event.cancelledAt && ownStatus.value ? STATUS_ICONS[ownStatus.value] : null)
const details = computed(() => eventRowDetails(props.event, classification.value, ownStatus.value, props.today))
</script>

<template>
  <NuxtLink
    :to="`/${event.id}`"
    class="relative flex gap-3.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-default transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented lg:px-4"
  >
    <span class="w-[34px] shrink-0 pt-[13px] text-center font-display">
      <span
        class="block text-[13px] leading-[18px] font-medium"
        :class="day.isToday ? 'text-(--accent-text)' : 'text-muted'"
      >{{ day.weekday }}</span>
      <span class="block text-2xl leading-7 font-bold tabular-nums">{{ day.day }}</span>
    </span>

    <span
      class="min-w-0 flex-1 py-[13px] text-sm leading-5 text-muted"
      :class="{ 'border-b border-default': divider }"
    >
      <span class="flex items-start gap-2 text-[17px] leading-[23px] font-semibold">
        <span class="sr-only">{{ `${eventCategoryLabels[category]}: ` }}</span>
        <span
          class="min-w-0 flex-1 text-pretty wrap-break-word"
          :class="event.cancelledAt ? 'line-through' : 'text-default'"
        >{{ event.name }}</span>
        <span
          v-if="statusIcon"
          role="img"
          :aria-label="statusIcon.label"
          :title="statusIcon.label"
          class="mt-[1.5px] flex shrink-0"
          :class="statusIcon.class"
        >
          <UIcon
            :name="statusIcon.icon"
            class="size-5"
          />
        </span>
      </span>

      <span class="mt-0.5 flex items-center gap-2.5">
        <span class="min-w-0 flex-1 truncate">
          <span
            v-if="event.startTime"
            class="font-semibold"
            :class="{ 'text-default': !event.cancelledAt }"
          >{{ event.startTime }}</span>
          <template v-if="event.startTime && location"> · </template>
          {{ location }}
        </span>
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
      </span>

      <span
        v-if="event.priority || details.length"
        class="flex items-start gap-2"
        :class="event.priority ? 'mt-1' : 'mt-0.5'"
      >
        <EventPriorityBadge :priority="event.priority" />
        <!-- Umbruch nur zwischen den Angaben, der Punkt bleibt am Zeilenende. -->
        <span class="min-w-0 flex-1">
          <template
            v-for="(detail, i) in details"
            :key="i"
          ><span class="whitespace-nowrap"><span :class="DETAIL_CLASSES[detail.tone]">{{ detail.text }}</span>{{ i < details.length - 1 ? ' ·' : '' }}</span>{{ ' ' }}</template>
        </span>
      </span>
    </span>
  </NuxtLink>
</template>
