<script setup lang="ts">
import type { EventListEntry, EventListTimeRange } from '~~/shared/types/events'
import { activeCompetitionFilters, emptyEventFilter, eventFilterQuery, filterEvents } from '~~/shared/utils/event/event-filter'
import { PAST_EVENTS_PATH } from '~~/shared/utils/route-class'

/** Ganze Seite einer Eventliste: Kopfleiste, Filter, Suche und Liste. Kommende und vergangene Events teilen sie sich. */
const props = defineProps<{ timeRange: EventListTimeRange }>()

const { loggedIn } = useUserSession()

const isPast = props.timeRange === 'past'
const back = useBackLink({ to: '/', label: 'Events' })

/** Nur bei den kommenden Events, und vor dem ersten `await`: Die Zeile gehört in den ersten Render. */
const pushNotice = isPast ? undefined : usePushNotice()

const { loaded, events, today, status, refresh } = useEventList(props.timeRange)
const list = useTemplateRef('list')
const { filter, change: changeFilter, reset: resetFilter, search, sheetOpen: filterSheetOpen } = useEventFilter(list)
const visibleEvents = computed(() => events.value ? filterEvents<EventListEntry>(events.value, filter.value) : null)
const activeFiltersHeight = ref(0)

const filterBar = useTemplateRef('filterBar')
const topBarFilterButton = useTemplateRef('topBarFilterButton')

/** Der sichtbare Filter-Button, sonst (Gäste mit offener Suche am Handy) der Anfang der Liste. */
function activeFiltersReturnFocus() {
  const buttons = [topBarFilterButton.value?.$el as HTMLElement | undefined, filterBar.value?.focusTarget()]
  return buttons.find(el => el?.getClientRects().length && getComputedStyle(el).visibility === 'visible')
    ?? list.value?.focusTarget()
}

/** Ohne Treffer geht die Suche in den vergangenen Events weiter. Die Filter bleiben hier. */
const pastSearch = computed(() => {
  const { search } = filter.value
  if (isPast || !search.trim()) return undefined
  return { path: PAST_EVENTS_PATH, query: eventFilterQuery({ ...emptyEventFilter, search }) }
})

/** Gäste begrüßt die Startseite mit dem Login. */
const hasStart = computed(() => !isPast && !loggedIn.value)
const startVisible = ref(hasStart.value)

/** Die Kopfleiste steht unter der Begrüßung oft dort, wo gleich die Tastatur liegt. */
function scrollToList() {
  if (hasStart.value) list.value?.$el.scrollIntoView()
}

await loaded
</script>

<template>
  <div
    class="[--event-filters-top:var(--app-top-bar-height)] lg:[--event-filters-top:calc(var(--ui-header-height)+3.75rem)]"
    :style="{ '--event-list-top': `calc(var(--event-filters-top) + ${activeFiltersHeight}px)` }"
  >
    <!-- `Lazy`: Eingeloggte brauchen den Code dafür nicht. -->
    <LazyEventGuestStart
      v-if="hasStart"
      v-model:visible="startVisible"
    />
    <!--
      Über den Monaten kleben mobil die Kopfleiste, am Desktop Kopfnavigation und Filterzeile
      (`--event-filters-top`), darunter die aktiven Filter (`--event-list-top`).
    -->
    <AppTopBar
      v-model:search="search"
      :title="isPast ? 'Vergangene Events' : hasStart ? 'Nächste Wettkämpfe' : 'Events'"
      :section="hasStart"
      :large-title="isPast"
      :back-label="isPast ? back.label.value : undefined"
      :back-to="back.to.value"
      search-label="Events suchen"
      search-placeholder="Name oder Ort"
      @back="back.goBack"
    >
      <template #actions="{ openSearch }">
        <AppTopBarButton
          v-if="!isPast"
          :to="PAST_EVENTS_PATH"
          icon="i-ph-clock-counter-clockwise"
          label="Vergangene Events"
          class="lg:h-9"
        />
        <AppTopBarButton
          icon="i-ph-magnifying-glass"
          label="Suchen"
          class="lg:hidden"
          @click="openSearch($event); scrollToList()"
        />
        <AppFilterButton
          v-if="!loggedIn"
          ref="topBarFilterButton"
          label="Weitere Filter"
          :count="activeCompetitionFilters(filter).length"
          class="lg:hidden"
          @click="filterSheetOpen = true"
        />
        <EventCreateSheet v-else-if="!isPast" />
      </template>
    </AppTopBar>

    <!--
      Leerraum am Seitenende, mobil für die Filterleiste bzw. bei Gästen die Login-Leiste. Den für Navigation und
      sicheren Rand bringt app.vue mit. Unter der Begrüßung mindestens ein Bildschirm: So bleibt die Kopfleiste
      beim Suchen oben, auch mit wenigen Treffern.
    -->
    <div
      class="mx-auto w-full max-w-(--app-column-width) lg:pb-14"
      :class="[loggedIn ? 'max-lg:pb-14' : 'max-lg:pb-29', hasStart ? 'min-h-svh' : '']"
    >
      <EventFilterBar
        ref="filterBar"
        :filter="filter"
        @change="changeFilter"
        @open-sheet="filterSheetOpen = true"
      />
      <EventActiveFilters
        v-model:height="activeFiltersHeight"
        :filter="filter"
        :return-focus="activeFiltersReturnFocus"
        @change="changeFilter"
      />
      <EventList
        ref="list"
        :events="visibleEvents"
        :today="today"
        :filtered="!!visibleEvents && visibleEvents.length < events!.length"
        :failed="status === 'error'"
        :empty-text="isPast ? 'Keine vergangenen Events' : 'Keine kommenden Events'"
        :past-search="pastSearch"
        @retry="refresh()"
        @reset-filter="resetFilter"
      >
        <template
          v-if="!isPast"
          #notice
        >
          <PushNotice :visible="!!pushNotice" />
        </template>
      </EventList>
      <EventLoginBar
        v-if="!loggedIn"
        :redundant="hasStart && startVisible"
      />
    </div>

    <EventFilterSheet
      v-model:open="filterSheetOpen"
      :filter="filter"
      :events="events ?? null"
      :count="visibleEvents?.length ?? null"
      @change="changeFilter"
    />
  </div>
</template>
