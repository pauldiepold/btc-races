<script setup lang="ts">
definePageMeta({ layout: 'subpage' })

const { loggedIn } = useUserSession()

defineOgImage('Default', { title: 'Events - Berlin Track Club' }, [
  { key: 'og', width: 1200, height: 630 },
  { key: 'whatsapp', width: 600, height: 600 },
])

useHead({ title: 'Events | Berlin Track Club' })

const { loaded, events, status, refresh } = useEventList('upcoming')
await loaded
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
