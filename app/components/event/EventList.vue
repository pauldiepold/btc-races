<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { EventListEntry } from '~~/shared/types/events'
import { groupEventsByMonth } from '~~/shared/utils/event-list'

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

const months = computed(() => groupEventsByMonth(props.events ?? []))
const headingId = useId()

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
      <template v-if="events?.length">
        <section
          v-for="month in months"
          :key="month.key"
          :aria-labelledby="`${headingId}-${month.key}`"
        >
          <h2
            :id="`${headingId}-${month.key}`"
            tabindex="-1"
            class="sticky top-(--event-list-top) z-10 bg-default pt-3.5 pr-[max(1rem,env(safe-area-inset-right))] pb-0.5 pl-[max(1rem,env(safe-area-inset-left))] text-base leading-[22px] tracking-normal text-default focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary lg:px-4"
          >
            {{ month.label }}
          </h2>
          <ul>
            <li
              v-for="(event, i) in month.events"
              :key="event.id"
            >
              <!-- `scroll-mt`: Mit Tastatur angesteuerte Zeilen bleiben nicht unter dem Monat liegen. -->
              <EventListRow
                :event="event"
                :today="today"
                :divider="i < month.events.length - 1"
                class="scroll-mt-[calc(var(--event-list-top)+38px)]"
              />
            </li>
          </ul>
        </section>
      </template>

      <AppEmptyState
        v-else-if="events"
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
