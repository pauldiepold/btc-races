<script setup lang="ts">
import { toggleCategory } from '~~/shared/utils/event-filter'
import { filterMyRegistrations, showsCategoryFilter } from '~~/shared/utils/my-registrations'

definePageMeta({ title: 'Meine Anmeldungen', layout: 'subpage' })

useHead({ title: 'Meine Anmeldungen | Berlin Track Club' })

const { loaded, registrations, today, status, refresh } = useMyRegistrations('upcoming')
const { filter, change: changeFilter } = useCategoryFilter(useTemplateRef('list'))

const visibleRegistrations = computed(() => registrations.value ? filterMyRegistrations(registrations.value, filter.value) : null)
const filterShown = computed(() => showsCategoryFilter(registrations.value ?? null, filter.value))

await loaded
</script>

<template>
  <div
    class="[--event-list-top:var(--app-top-bar-height)]"
    :class="filterShown ? 'lg:[--event-list-top:calc(var(--ui-header-height)+3.75rem)]' : 'lg:[--event-list-top:var(--ui-header-height)]'"
  >
    <!-- Über den Monaten (`--event-list-top`) kleben mobil die Kopfleiste, am Desktop Kopfnavigation und Filterzeile. -->
    <AppTopBar title="Meine Anmeldungen" />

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
        @toggle="changeFilter(toggleCategory(filter, $event))"
      />
      <RegistrationMyRegistrationList
        ref="list"
        :registrations="visibleRegistrations"
        :category="filter.category"
        :today="today"
        :failed="status === 'error'"
        @retry="refresh()"
      />
    </div>
  </div>
</template>
