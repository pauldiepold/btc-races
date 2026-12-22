<script setup lang="ts">
import type { EventBasics } from '~~/shared/types/events'
import { deadlineCountdown } from '~~/shared/utils/deadlines'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import { formatEventDay } from '~~/shared/utils/events'

/** Absage-Hinweis, Ort, Meldeschluss und Beschreibung. */
const props = defineProps<{
  /** Der Absage-Grund fehlt, solange nur die Daten der Eventliste da sind. */
  event: EventBasics & { cancelReason?: string | null }
}>()

const caps = computed(() => eventTypeCapabilities[props.event.type])

const mapsUrl = computed(() => props.event.location
  ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(props.event.location)}`
  : undefined,
)

const deadline = computed(() => {
  const { registrationDeadline, cancelledAt } = props.event
  if (!registrationDeadline || cancelledAt || !caps.value.showsRegistrationDeadline) return null
  return `${formatEventDay(registrationDeadline)} (${deadlineCountdown(registrationDeadline)})`
})

const deadlineHint = computed(() => {
  if (caps.value.hasLadvStandManagement) return 'Die Meldung bei LADV erfolgt durch die Coaches.'
  if (caps.value.requiresExternalRegistration) return 'Du meldest dich eigenständig beim Veranstalter an.'
  return null
})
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
      v-if="event.location || deadline"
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
        v-if="deadline"
        class="flex gap-3 px-4 py-3"
      >
        <UIcon
          name="i-ph-hourglass-medium"
          class="mt-px size-[22px] shrink-0 text-muted"
        />
        <div class="min-w-0 flex-1">
          <p class="text-sm text-muted">
            Meldeschluss
          </p>
          <p class="font-display font-semibold">
            {{ deadline }}
          </p>
          <p
            v-if="deadlineHint"
            class="mt-1 text-sm leading-[1.4] text-balance text-muted"
          >
            {{ deadlineHint }}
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
