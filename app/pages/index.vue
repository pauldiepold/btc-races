<script setup lang="ts">
import type { EventListEntry } from '~~/shared/types/events'
import { emptyEventFilter, filterEvents } from '~~/shared/utils/event-filter'

definePageMeta({ layout: 'subpage' })

const { loggedIn } = useUserSession()

defineOgImage('Default', { title: 'Events - Berlin Track Club' }, [
  { key: 'og', width: 1200, height: 630 },
  { key: 'whatsapp', width: 600, height: 600 },
])

useHead({ title: 'Events | Berlin Track Club' })

const { loaded, events, status, refresh } = useEventList('upcoming')
const { filter, change: changeFilter } = useEventFilter(useTemplateRef('list'))
const visibleEvents = computed(() => events.value ? filterEvents<EventListEntry>(events.value, filter.value) : null)
await loaded
</script>

<template>
  <div
    class="[--event-list-top:var(--app-top-bar-height)]"
    :class="loggedIn ? 'lg:[--event-list-top:calc(var(--ui-header-height)+3.75rem)]' : 'lg:[--event-list-top:var(--ui-header-height)]'"
  >
    <!-- Über den Monaten kleben mobil die Kopfleiste, am Desktop Kopfnavigation und Filterzeile. -->
    <AppTopBar title="Events">
      <template #actions>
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
        :filter="filter"
        @change="changeFilter"
      />
      <EventList
        ref="list"
        :events="visibleEvents"
        :filtered="!!visibleEvents && visibleEvents.length < events!.length"
        :failed="status === 'error'"
        empty-text="Keine kommenden Events"
        @retry="refresh()"
        @reset-filter="changeFilter(emptyEventFilter)"
      />
    </div>
  </div>
</template>
