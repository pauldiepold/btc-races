<script setup lang="ts">
import {
  activeCompetitionFilters,
  noCompetitionFilters,
  setCompetitionFilters,
  type CompetitionFilters,
  type EventFilter,
} from '~~/shared/utils/event/event-filter'

/** Gesetzte weitere Filter der Eventliste, siehe `AppActiveFilters`. Klebt bei `--event-filters-top`. */
const props = defineProps<{
  filter: EventFilter
  /** Bekommt den Fokus, wenn der letzte Filter weg ist. */
  returnFocus: () => HTMLElement | null | undefined
}>()

const emit = defineEmits<{ change: [filter: EventFilter] }>()

const height = defineModel<number>('height', { required: true })

const active = computed(() => activeCompetitionFilters(props.filter)
  .map(key => ({ key, label: competitionFilterLabel(props.filter, key) })))

function remove(key: keyof CompetitionFilters) {
  emit('change', setCompetitionFilters(props.filter, { [key]: noCompetitionFilters[key] }))
}
</script>

<template>
  <AppActiveFilters
    v-model:height="height"
    :filters="active"
    :return-focus="returnFocus"
    class="top-(--event-filters-top)"
    @remove="remove"
  />
</template>
