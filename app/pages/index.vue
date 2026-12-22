<script setup lang="ts">
import type { EventListResponse } from '~~/shared/types/events'

definePageMeta({ layout: 'subpage' })

const { loggedIn } = useUserSession()

defineOgImage('Default', { title: 'Events - Berlin Track Club' }, [
  { key: 'og', width: 1200, height: 630 },
  { key: 'whatsapp', width: 600, height: 600 },
])

useHead({ title: 'Events | Berlin Track Club' })

// `forward` heißt: mit Zurück wieder hier. Die gemerkte Scroll-Position braucht die fertige
// Liste, daher darauf warten. Sonst steht die Seite sofort da und zeigt Platzhalter.
const returning = import.meta.client && !!window.history.state?.forward

const { data: events, status, refresh } = await useFetch<EventListResponse>('/api/events', {
  key: EVENT_LIST_KEY,
  query: { timeRange: 'upcoming' },
  lazy: !returning,
})
</script>

<template>
  <div class="[--event-list-top:var(--app-top-bar-height)] lg:[--event-list-top:var(--ui-header-height)]">
    <!-- Mobil klebt diese Leiste über den Monaten, am Desktop nur die Kopfnavigation. -->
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

    <!-- Eingeloggt kommt der Leerraum am Seitenende mobil von der Navigation (app.vue) -->
    <div
      class="mx-auto w-full max-w-(--app-column-width) lg:pb-14"
      :class="loggedIn ? '' : 'pb-10'"
    >
      <EventList
        :events="events ?? null"
        :failed="status === 'error'"
        empty-text="Keine kommenden Events"
        @retry="refresh()"
      />
    </div>
  </div>
</template>
