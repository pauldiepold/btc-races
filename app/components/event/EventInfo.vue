<script setup lang="ts">
import type { EventBasics } from '~~/shared/types/events'
import { deadlineCountdown, deadlineUrgency, type DeadlineUrgency } from '~~/shared/utils/event/deadlines'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import { formatEventDay } from '~~/shared/utils/event/events'
import { mapsTarget } from '~~/shared/utils/location/locations'
import { reportingInfo } from '~~/shared/utils/registration/registration'

/** Absage-Hinweis, Ort, Meldeschluss, wer beim Veranstalter meldet, und Beschreibung. */
const props = defineProps<{
  /** Der Absage-Grund fehlt, solange nur die Daten der Eventliste da sind. */
  event: EventBasics & { cancelReason?: string | null }
  /** Aus `useToday`, für die Restzeit */
  today: Date
}>()

const mapsUrl = computed(() => mapsTarget({
  name: props.event.location,
  address: props.event.locationAddress,
  mapsUrl: props.event.locationMapsUrl,
}))

const DEADLINE_CLASSES: Record<DeadlineUrgency, { icon: string, badge: string }> = {
  normal: { icon: 'text-primary', badge: 'bg-(--ui-border) text-default' },
  soon: { icon: 'text-(--status-tentative)', badge: 'bg-(--status-tentative-bg) text-(--status-tentative)' },
  expired: { icon: 'text-muted', badge: 'bg-(--ui-border) text-(--surface-text-muted)' },
  none: { icon: 'text-muted', badge: '' },
}

const deadline = computed(() => {
  const { registrationDeadline, cancelledAt } = props.event
  if (!registrationDeadline || cancelledAt || !eventTypeCapabilities[props.event.type].showsRegistrationDeadline) return null
  return {
    day: formatEventDay(registrationDeadline),
    countdown: deadlineCountdown(registrationDeadline, props.today),
    ...DEADLINE_CLASSES[deadlineUrgency(registrationDeadline, props.today)],
  }
})

const reporting = computed(() => reportingInfo(props.event, props.today))
</script>

<template>
  <div>
    <section
      v-if="event.cancelledAt"
      aria-label="Absage"
      class="mx-4 mt-4 mb-1 flex gap-3 rounded-sm bg-(--status-negative-bg) px-4 py-3.5"
    >
      <UIcon
        name="i-ph-calendar-x"
        class="size-6 shrink-0 text-(--status-negative)"
      />
      <div class="min-w-0 wrap-anywhere">
        <p class="font-display text-lg leading-6 font-bold text-(--status-negative)">
          Abgesagt
        </p>
        <p
          v-if="event.cancelReason"
          class="mt-0.5"
        >
          {{ event.cancelReason }}
        </p>
        <p class="mt-1 text-sm leading-5 text-(--surface-text-muted)">
          am {{ formatEventDay(event.cancelledAt) }}
        </p>
      </div>
    </section>

    <div
      v-if="event.location || deadline || reporting"
      :class="event.cancelledAt ? 'pt-1' : 'pt-3'"
    >
      <AppListRow
        v-if="event.location"
        icon="i-ph-map-pin"
        :icon-tone="event.cancelledAt ? 'muted' : 'accent'"
        :title="event.location"
        :description="event.locationAddress ?? undefined"
        :to="mapsUrl"
        external
      />
      <!-- Linien erst ab dem Text, wie in den Listen -->
      <div
        v-if="event.location && deadline"
        class="ms-12.5 me-4 border-t border-accented"
      />
      <div
        v-if="deadline"
        class="flex gap-3 px-4 py-3"
      >
        <UIcon
          name="i-ph-hourglass-medium"
          class="mt-px size-[22px] shrink-0"
          :class="deadline.icon"
        />
        <div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
          <div>
            <p class="text-sm leading-5 text-muted">
              Meldeschluss
            </p>
            <p class="font-semibold">
              {{ deadline.day }}
            </p>
          </div>
          <span
            class="ms-auto shrink-0 rounded-sm px-2 py-0.5 text-sm leading-5 font-semibold"
            :class="deadline.badge"
          >{{ deadline.countdown }}</span>
        </div>
      </div>
      <div
        v-if="(event.location || deadline) && reporting"
        class="ms-12.5 me-4 border-t border-accented"
      />
      <AppListRow
        v-if="reporting"
        icon="i-ph-info"
        align-top
        :title="reporting.title"
        :description="reporting.description"
        class="py-3"
      />
    </div>

    <p
      v-if="event.description"
      class="px-4 pt-2.5 text-pretty wrap-anywhere"
    >
      {{ event.description }}
    </p>
  </div>
</template>
