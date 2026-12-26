<script setup lang="ts">
import type { EventListTimeRange, MyRegistration } from '~~/shared/types/events'
import { categoryFilterQuery } from '~~/shared/utils/event/event-filter'
import { groupEventsByMonth } from '~~/shared/utils/event/event-list'
import { splitNextRegistration } from '~~/shared/utils/registration/my-registrations'
import type { EventCategory } from '~~/shared/utils/registration/registration'

/**
 * Eigene Anmeldungen nach Monaten, kommend mit „Als Nächstes“ darüber, samt Platzhaltern, Ladefehler und leerer Liste. Die Seite
 * setzt `--event-list-top`, siehe `EventMonthSections`.
 */
const props = defineProps<{
  timeRange: EventListTimeRange
  /** Schon gefiltert. `null`, solange keine Liste da ist. */
  registrations: MyRegistration[] | null
  /** Gewählte Art, für den Text ohne Treffer */
  category: EventCategory | null
  /** Aus `useToday`, für „Heute“ und Meldeschluss */
  today: Date
  /** Laden fehlgeschlagen, zählt nur ohne Liste. */
  failed: boolean
}>()

defineEmits<{ retry: [] }>()

const split = computed(() => {
  const registrations = props.registrations ?? []
  return props.timeRange === 'upcoming' ? splitNextRegistration(registrations) : { next: null, rest: registrations }
})
const months = computed(() => groupEventsByMonth(split.value.rest, ({ event }) => event.date))

const root = useTemplateRef<HTMLElement>('root')
defineExpose({
  /** Anfang der Liste: „Als Nächstes“ oder der erste Monat, ohne Anmeldungen der Link zu den Events. */
  focusTarget: () => root.value?.querySelector<HTMLElement>('h2, a'),
})

const SKELETON_ROWS = [
  { name: 'w-[53%]', place: 'w-[38%]' },
  { name: 'w-[47%]', place: 'w-[44%]', details: 'w-[31%]' },
  { name: 'w-[62%]', place: 'w-[47%]', details: 'w-[61%]' },
  { name: 'w-[44%]', place: 'w-[40%]' },
  { name: 'w-[50%]', place: 'w-[42%]' },
  { name: 'w-[58%]', place: 'w-[36%]' },
]
</script>

<template>
  <div
    ref="root"
    class="scroll-mt-(--event-list-top)"
  >
    <template v-if="registrations?.length">
      <RegistrationMyNextRegistration
        v-if="split.next"
        :registration="split.next"
        :today="today"
        class="mb-3"
      />
      <div>
        <EventMonthSections
          v-slot="{ entry, divider }"
          :months="months"
        >
          <RegistrationMyRegistrationRow
            :registration="entry"
            :today="today"
            :divider="divider"
          />
        </EventMonthSections>
      </div>
    </template>

    <AppEmptyState
      v-else-if="registrations && category"
      accent
      :icon="eventCategoryIcons[category]"
      :title="`${eventCategoryNouns[category].none} in deinen Anmeldungen`"
    >
      <UButton
        v-if="timeRange === 'upcoming'"
        :to="{ path: '/', query: categoryFilterQuery({ category }) }"
        :label="`${eventCategoryNouns[category].plural} ansehen`"
        class="h-11 px-4 text-base font-bold"
      />
    </AppEmptyState>

    <AppEmptyState
      v-else-if="registrations"
      accent
      icon="i-ph-calendar-blank"
      :title="timeRange === 'past' ? 'Noch keine vergangenen Anmeldungen' : 'Keine kommenden Anmeldungen'"
    >
      <UButton
        v-if="timeRange === 'upcoming'"
        to="/"
        label="Events ansehen"
        class="h-11 px-4 text-base font-bold"
      />
    </AppEmptyState>

    <AppEmptyState
      v-else-if="failed"
      role="alert"
      icon="i-ph-wifi-slash"
      title="Anmeldungen konnten nicht geladen werden"
      description="Prüfe deine Verbindung und versuche es noch einmal."
    >
      <UButton
        label="Erneut versuchen"
        class="h-11 px-4 text-base font-bold"
        @click="$emit('retry')"
      />
    </AppEmptyState>

    <template v-else>
      <RegistrationMyNextRegistrationSkeleton
        v-if="timeRange === 'upcoming'"
        class="mb-3"
      />
      <EventMonthSkeleton
        label="Anmeldungen werden geladen"
        :rows="SKELETON_ROWS"
      />
    </template>
  </div>
</template>
