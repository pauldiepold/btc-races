<script setup lang="ts">
import type { EventListEntry } from '~~/shared/types/events'
import { eventDayColumn, eventDeadlineNotice, shortEventLocation } from '~~/shared/utils/event-list'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import type { RegistrationStatus } from '~~/shared/utils/registration'
import { REGISTRATION_STATUS_CLASSES } from '~~/shared/utils/registration-ui'

/**
 * Event in der Liste. Die ganze Zeile ist ein Link, daher nur Fließelemente (`span`).
 * Sie ist `relative` wegen des `sr-only`-Texts: Ohne diesen Bezug wirkt `overflow-anchor: none`
 * am Dokument nicht mehr, und die Liste verrutscht beim Filtern (`change` in `useEventFilter`).
 */
const props = defineProps<{ event: EventListEntry, today: Date }>()

const STATUS_BADGES: Record<RegistrationStatus, { icon: string, label: string, class: string }> = {
  registered: { icon: 'i-ph-check-circle-fill', label: 'Angemeldet', class: REGISTRATION_STATUS_CLASSES.registered },
  yes: { icon: 'i-ph-check-circle-fill', label: 'Dabei', class: REGISTRATION_STATUS_CLASSES.yes },
  maybe: { icon: 'i-ph-question-fill', label: 'Vielleicht', class: REGISTRATION_STATUS_CLASSES.maybe },
  canceled: { icon: 'i-ph-x-circle-fill', label: 'Abgemeldet', class: REGISTRATION_STATUS_CLASSES.canceled },
  // Zurückhaltend: Das Event ist für einen erledigt.
  no: { icon: 'i-ph-x-circle-fill', label: 'Nicht dabei', class: '' },
}
const CANCELLED_BADGE = { icon: 'i-ph-x-circle-fill', label: 'Abgesagt', class: REGISTRATION_STATUS_CLASSES.canceled }

const category = computed(() => eventTypeCapabilities[props.event.type].category)
const day = computed(() => eventDayColumn(props.event.date, props.today))

const location = computed(() => shortEventLocation(props.event.location))

const classification = computed(() => {
  const { raceType, championshipType, isWrc } = props.event
  return [
    raceType && eventRaceTypeLabels[raceType],
    championshipType && championshipType !== 'none' && eventChampionshipLabels[championshipType],
    isWrc && 'WRC',
  ].filter(Boolean).join(' · ')
})

const ownStatus = computed(() => 'ownRegistrationStatus' in props.event ? props.event.ownRegistrationStatus : null)
const badge = computed(() => {
  if (props.event.cancelledAt) return CANCELLED_BADGE
  return ownStatus.value && STATUS_BADGES[ownStatus.value]
})
const deadline = computed(() => eventDeadlineNotice(props.event, ownStatus.value, props.today))
const ladvTodoCount = computed(() => props.event.adminTodoCount ?? 0)
</script>

<template>
  <NuxtLink
    :to="`/${event.id}`"
    class="relative flex gap-3.5 py-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-default transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented lg:px-4"
  >
    <span class="w-[34px] shrink-0 text-center font-display">
      <span
        class="block text-[13px] leading-[18px] font-medium"
        :class="day.isToday ? 'text-(--accent-text)' : 'text-muted'"
      >{{ day.weekday }}</span>
      <span class="block text-2xl leading-7 font-bold tabular-nums">{{ day.day }}</span>
    </span>

    <span class="min-w-0 flex-1 text-sm leading-5 text-muted">
      <span class="flex items-start gap-2 text-[17px] leading-[23px] font-semibold text-default">
        <UIcon
          :name="eventCategoryIcons[category]"
          class="mt-0.5 size-[19px] shrink-0 text-muted"
        />
        <span class="sr-only">{{ `${eventCategoryLabels[category]}: ` }}</span>
        <span class="min-w-0 flex-1 text-pretty wrap-break-word">{{ event.name }}</span>
        <EventPriorityBadge :priority="event.priority" />
      </span>

      <span class="mt-0.5 flex items-center gap-2.5">
        <span class="min-w-0 flex-1 truncate">
          <span
            v-if="event.startTime"
            class="font-semibold text-default"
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
        v-if="classification || badge || deadline || ladvTodoCount"
        class="mt-[7px] flex flex-wrap items-center gap-x-2.5 gap-y-1.5"
      >
        <span v-if="classification">{{ classification }}</span>
        <span
          v-if="badge"
          class="inline-flex items-center gap-[5px] rounded-sm py-px font-semibold"
          :class="[badge.class, badge.class ? 'pr-[7px] pl-[5px]' : '']"
        >
          <UIcon
            :name="badge.icon"
            class="size-4 shrink-0"
          />
          {{ badge.label }}
        </span>
        <span
          v-if="deadline"
          class="inline-flex items-center gap-[5px]"
          :class="deadline.urgency === 'soon' ? 'font-semibold text-(--status-tentative)' : ''"
        >
          <UIcon
            name="i-ph-hourglass-medium"
            class="size-4 shrink-0"
          />
          {{ deadline.text }}
        </span>
        <span
          v-if="ladvTodoCount"
          class="inline-flex items-center gap-[5px] rounded-sm border border-(--status-tentative-border) pr-[7px] pl-[5px] font-semibold text-(--status-tentative)"
        >
          <UIcon
            name="i-ph-clipboard-text"
            class="size-4 shrink-0"
          />
          {{ ladvTodoCount === 1 ? '1 LADV-Todo' : `${ladvTodoCount} LADV-Todos` }}
        </span>
      </span>
    </span>
  </NuxtLink>
</template>
