<script setup lang="ts">
import type { EventBasics } from '~~/shared/types/events'
import { deadlineCountdown } from '~~/shared/utils/deadlines'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import { formatEventDay } from '~~/shared/utils/events'
import { externalReportingHint } from '~~/shared/utils/registration'

/** Absage-Hinweis, Ort, Meldeschluss, Hinweis zur Meldung und Beschreibung. */
const props = defineProps<{
  /** Der Absage-Grund fehlt, solange nur die Daten der Eventliste da sind. */
  event: EventBasics & { cancelReason?: string | null }
}>()

const mapsUrl = computed(() => props.event.location
  ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(props.event.location)}`
  : undefined,
)

const deadline = computed(() => {
  const { registrationDeadline, cancelledAt } = props.event
  if (!registrationDeadline || cancelledAt || !eventTypeCapabilities[props.event.type].showsRegistrationDeadline) return null
  return `${formatEventDay(registrationDeadline)} (${deadlineCountdown(registrationDeadline)})`
})

const reportingHint = computed(() => props.event.cancelledAt ? null : externalReportingHint(props.event.type))
</script>

<template>
  <div>
    <section
      v-if="event.cancelledAt"
      aria-label="Absage"
      class="mx-4 mt-3.5 flex gap-3 rounded-sm border border-(--status-negative-border) bg-(--status-negative-bg) px-4 py-3.5"
    >
      <UIcon
        name="i-ph-calendar-x"
        class="size-6 shrink-0 text-(--status-negative)"
      />
      <div class="min-w-0 wrap-anywhere">
        <p class="font-bold text-(--status-negative)">
          Abgesagt am {{ formatEventDay(event.cancelledAt) }}
        </p>
        <p
          v-if="event.cancelReason"
          class="mt-0.5"
        >
          Grund: {{ event.cancelReason }}
        </p>
      </div>
    </section>

    <div
      v-if="event.location || deadline || reportingHint"
      class="divide-y divide-default border-y border-default"
      :class="event.cancelledAt ? 'mt-3.5' : 'mt-2.5'"
    >
      <AppListRow
        v-if="event.location"
        icon="i-ph-map-pin"
        :title="event.location"
        :to="mapsUrl"
        external
      />
      <div
        v-if="deadline || reportingHint"
        class="flex gap-3 px-4 py-3"
        :class="deadline ? '' : 'items-center'"
      >
        <UIcon
          :name="deadline ? 'i-ph-hourglass-medium' : 'i-ph-info'"
          class="mt-px size-[22px] shrink-0 text-muted"
        />
        <div class="min-w-0 flex-1">
          <template v-if="deadline">
            <p class="text-sm text-muted">
              Meldeschluss
            </p>
            <p class="mb-1 font-display font-semibold last:mb-0">
              {{ deadline }}
            </p>
          </template>
          <p
            v-if="reportingHint"
            class="text-sm leading-[1.4] text-balance text-muted"
          >
            {{ reportingHint }}
          </p>
        </div>
      </div>
    </div>

    <p
      v-if="event.description"
      class="px-4 pt-[18px] text-pretty wrap-anywhere"
    >
      {{ event.description }}
    </p>
  </div>
</template>
