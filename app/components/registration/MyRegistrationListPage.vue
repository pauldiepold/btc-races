<script setup lang="ts">
import type { EventListTimeRange } from '~~/shared/types/events'
import { toggleCategory } from '~~/shared/utils/event/event-filter'
import { filterMyRegistrations, showsCategoryFilter } from '~~/shared/utils/registration/my-registrations'
import type { EventCategory } from '~~/shared/utils/registration/registration'
import { PAST_REGISTRATIONS_PATH } from '~~/shared/utils/route-class'

/** Ganze Seite der eigenen Anmeldungen: Kopfleiste, Art-Filter und Liste. „Meine“ und „Vergangene Anmeldungen“ teilen sie sich. */
const props = defineProps<{ timeRange: EventListTimeRange }>()

const isPast = props.timeRange === 'past'
const back = useBackLink({ to: '/anmeldungen', label: 'Meine Anmeldungen' })

const { loaded, registrations, today, status, refresh } = useMyRegistrations(props.timeRange)
const list = useTemplateRef('list')
const { filter, change: changeFilter } = useCategoryFilter(list)

const visibleRegistrations = computed(() => registrations.value ? filterMyRegistrations(registrations.value, filter.value) : null)
const filterShown = computed(() => showsCategoryFilter(registrations.value ?? null, filter.value))

async function toggle(category: EventCategory) {
  await changeFilter(toggleCategory(filter.value, category))
  // Ohne Auswahl verschwindet die Leiste, wenn es nur eine Art gibt, und mit ihr der Fokus.
  if (!filterShown.value) list.value?.focusTarget()?.focus({ preventScroll: true })
}

await loaded
</script>

<template>
  <div
    class="[--event-list-top:var(--app-top-bar-height)]"
    :class="filterShown ? 'lg:[--event-list-top:calc(var(--ui-header-height)+3.75rem)]' : 'lg:[--event-list-top:var(--ui-header-height)]'"
  >
    <!-- Über den Monaten (`--event-list-top`) kleben mobil die Kopfleiste, am Desktop Kopfnavigation und Filterzeile. -->
    <AppTopBar
      :title="isPast ? 'Vergangene Anmeldungen' : 'Meine Anmeldungen'"
      :large-title="isPast"
      :back-label="isPast ? back.label.value : undefined"
      :back-to="back.to.value"
      @back="back.goBack"
    >
      <template
        v-if="!isPast"
        #actions
      >
        <AppTopBarButton
          :to="PAST_REGISTRATIONS_PATH"
          icon="i-ph-clock-counter-clockwise"
          label="Vergangene"
          aria-label="Vergangene Anmeldungen"
          class="lg:h-9"
        />
      </template>
    </AppTopBar>

    <!-- Leerraum am Seitenende, mobil für die Filterleiste. Den für Navigation und sicheren Rand bringt app.vue mit. -->
    <div
      class="mx-auto w-full max-w-(--app-column-width) lg:pb-14"
      :class="{ 'max-lg:pb-14': filterShown }"
    >
      <AppFilterBar
        v-if="filterShown"
        :options="eventCategoryOptions"
        options-label="Art"
        :selected="filter.category"
        @toggle="toggle"
      />
      <RegistrationMyRegistrationList
        ref="list"
        :time-range="timeRange"
        :registrations="visibleRegistrations"
        :category="filter.category"
        :today="today"
        :failed="status === 'error'"
        @retry="refresh()"
      />
    </div>
  </div>
</template>
