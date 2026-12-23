<script setup lang="ts">
import { activeCompetitionFilters, toggleEventCategory, type EventFilter } from '~~/shared/utils/event-filter'
import { EVENT_CATEGORIES } from '~~/shared/utils/registration'

/**
 * Filter nach Event-Art, der Weg zu den weiteren Filtern und am Desktop die Suche, siehe
 * `AppFilterBar`. Gäste sehen nur Wettkämpfe: Ihnen fehlt die Art, und mobil sitzt ihr Filter-Icon
 * in der Kopfleiste.
 */
defineProps<{ filter: EventFilter }>()

defineEmits<{ change: [filter: EventFilter], openSheet: [] }>()

const { loggedIn } = useUserSession()

const categories = computed(() => loggedIn.value
  ? EVENT_CATEGORIES.map(value => ({ value, label: eventCategoryLabels[value], icon: eventCategoryIcons[value] }))
  : [])

const filterButton = useTemplateRef('filterButton')
defineExpose({
  /** Ziel für den Fokus, wenn der letzte weitere Filter entfernt ist. */
  focusTarget: () => filterButton.value?.$el as HTMLElement | undefined,
})
</script>

<template>
  <AppFilterBar
    :options="categories"
    options-label="Art"
    :selected="filter.category"
    :search="filter.search"
    search-label="Events suchen"
    search-placeholder="Name oder Ort"
    @toggle="$emit('change', toggleEventCategory(filter, $event))"
    @update:search="$emit('change', { ...filter, search: $event })"
  >
    <EventFilterButton
      ref="filterButton"
      :count="activeCompetitionFilters(filter).length"
      @click="$emit('openSheet')"
    />
  </AppFilterBar>
</template>
