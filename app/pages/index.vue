<script setup lang="ts">
import type { EventListEntry } from '~~/shared/types/events'
import { filterEvents } from '~~/shared/utils/event-filter'

definePageMeta({ layout: 'subpage' })

const { loggedIn } = useUserSession()

defineOgImage('Default', { title: 'Events - Berlin Track Club' }, [
  { key: 'og', width: 1200, height: 630 },
  { key: 'whatsapp', width: 600, height: 600 },
])

useHead({ title: 'Events | Berlin Track Club' })

const { loaded, events, status, refresh } = useEventList('upcoming')
const list = useTemplateRef('list')
const { filter, change: changeFilter, reset: resetFilter, search, sheetOpen: filterSheetOpen } = useEventFilter(list)
const visibleEvents = computed(() => events.value ? filterEvents<EventListEntry>(events.value, filter.value) : null)
const activeFiltersHeight = ref(0)

/** Gäste haben keine Filterzeile. */
const filterBar = useTemplateRef('filterBar')
const activeFiltersReturnFocus = () => (filterBar.value ?? list.value)?.focusTarget()

await loaded
</script>

<template>
  <div
    class="[--event-filters-top:var(--app-top-bar-height)]"
    :class="loggedIn ? 'lg:[--event-filters-top:calc(var(--ui-header-height)+3.75rem)]' : 'lg:[--event-filters-top:var(--ui-header-height)]'"
    :style="{ '--event-list-top': `calc(var(--event-filters-top) + ${activeFiltersHeight}px)` }"
  >
    <!--
      Über den Monaten kleben mobil die Kopfleiste, am Desktop Kopfnavigation und Filterzeile
      (`--event-filters-top`), darunter die aktiven Filter (`--event-list-top`).
    -->
    <AppTopBar
      v-model:search="search"
      title="Events"
      search-label="Events suchen"
      search-placeholder="Name oder Ort"
    >
      <template #actions="{ openSearch }">
        <AppTopBarButton
          icon="i-ph-magnifying-glass"
          label="Suchen"
          class="lg:hidden"
          @click="openSearch"
        />
        <EventCreateModal v-if="loggedIn">
          <AppTopBarButton
            icon="i-ph-plus"
            label="Event erstellen"
            primary
          />
        </EventCreateModal>
      </template>
    </AppTopBar>

    <!-- Leerraum am Seitenende, eingeloggt mobil für die Filterleiste. Den für die Navigation bringt app.vue mit. -->
    <div
      class="mx-auto w-full max-w-(--app-column-width) lg:pb-14"
      :class="loggedIn ? 'max-lg:pb-14' : 'pb-10'"
    >
      <EventFilterBar
        v-if="loggedIn"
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
        :filtered="!!visibleEvents && visibleEvents.length < events!.length"
        :failed="status === 'error'"
        empty-text="Keine kommenden Events"
        @retry="refresh()"
        @reset-filter="resetFilter"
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
