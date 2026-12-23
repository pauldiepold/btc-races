<script setup lang="ts">
import type { MyRegistration } from '~~/shared/types/events'
import { groupEventsByMonth } from '~~/shared/utils/event-list'

/**
 * Eigene Anmeldungen nach Monaten, samt Platzhaltern, Ladefehler und leerer Liste. Die Seite
 * setzt `--event-list-top`, siehe `EventMonthSections`.
 */
const props = defineProps<{
  /** `null`, solange keine Liste da ist. */
  registrations: MyRegistration[] | null
  /** Aus `useToday`, für „Heute“ und Meldeschluss */
  today: Date
  /** Laden fehlgeschlagen, zählt nur ohne Liste. */
  failed: boolean
}>()

defineEmits<{ retry: [] }>()

const months = computed(() => groupEventsByMonth(props.registrations ?? [], ({ event }) => event.date))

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
  <div class="scroll-mt-(--event-list-top)">
    <EventMonthSections
      v-if="registrations?.length"
      v-slot="{ entry, divider }"
      :months="months"
    >
      <RegistrationMyRegistrationRow
        :registration="entry"
        :today="today"
        :divider="divider"
      />
    </EventMonthSections>

    <AppEmptyState
      v-else-if="registrations"
      icon="i-ph-calendar-blank"
      title="Keine kommenden Anmeldungen"
    >
      <UButton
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

    <EventMonthSkeleton
      v-else
      label="Anmeldungen werden geladen"
      :rows="SKELETON_ROWS"
    />
  </div>
</template>
