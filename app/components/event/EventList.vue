<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { EventListEntry } from '~~/shared/types/events'
import { groupEventsByMonth } from '~~/shared/utils/event/event-list'

/**
 * Events nach Monaten, samt Platzhaltern, Ladefehler und leerer Liste. Die Monate kleben
 * unter allem, was die Seite darüber kleben lässt: Dessen Unterkante setzt sie als
 * `--event-list-top` am Container.
 */
const props = defineProps<{
  /** `null`, solange keine Liste da ist. */
  events: EventListEntry[] | null
  /** Aus `useToday`, für „Heute“ und Meldeschluss */
  today: Date
  /** Laden fehlgeschlagen, zählt nur ohne Liste. */
  failed: boolean
  /** Etwa „Keine kommenden Events“ */
  emptyText: string
  /** Es gäbe Events, aber der Filter blendet welche aus. */
  filtered: boolean
  /** Ziel für „In vergangenen Events suchen“, wenn nichts gefunden ist. */
  pastSearch?: RouteLocationRaw
}>()

defineEmits<{ retry: [], resetFilter: [] }>()

defineSlots<{
  /** Zeile über dem ersten Monat. Sie gehört zur Liste, damit Filtern sie nicht wegscrollt. */
  notice?: () => unknown
}>()

const months = computed(() => groupEventsByMonth(props.events ?? [], event => event.date))

const content = useTemplateRef<HTMLElement>('content')
defineExpose({
  /** Anfang der Liste: der erste Monat, ohne Events der Button zum Zurücksetzen. */
  focusTarget: () => content.value?.querySelector<HTMLElement>('h2, button'),
})
</script>

<template>
  <div class="scroll-mt-(--event-list-top)">
    <slot name="notice" />
    <div ref="content">
      <EventMonthSections
        v-if="events?.length"
        v-slot="{ entry, divider }"
        :months="months"
      >
        <EventListRow
          :event="entry"
          :today="today"
          :divider="divider"
        />
      </EventMonthSections>

      <AppEmptyState
        v-else-if="events"
        accent
        icon="i-ph-calendar-x"
        :title="filtered || pastSearch ? `${emptyText} gefunden` : emptyText"
      >
        <UButton
          v-if="pastSearch"
          :to="pastSearch"
          label="In vergangenen Events suchen"
          class="h-11 px-4 text-base font-bold"
        />
        <UButton
          v-if="filtered || pastSearch"
          label="Suche und Filter zurücksetzen"
          color="neutral"
          variant="outline"
          class="h-11 bg-transparent px-4 text-base font-semibold"
          @click="$emit('resetFilter')"
        />
      </AppEmptyState>

      <AppEmptyState
        v-else-if="failed"
        role="alert"
        icon="i-ph-wifi-slash"
        title="Events konnten nicht geladen werden"
        description="Prüfe deine Verbindung und versuche es noch einmal."
      >
        <UButton
          label="Erneut versuchen"
          class="h-11 px-4 text-base font-bold"
          @click="$emit('retry')"
        />
      </AppEmptyState>

      <EventListSkeleton v-else />
    </div>
  </div>
</template>
