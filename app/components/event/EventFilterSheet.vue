<script setup lang="ts">
import type { EventListEntry } from '~~/shared/types/events'
import {
  availableCompetitionFilters,
  noCompetitionFilters,
  setCompetitionFilters,
  type CompetitionFilters,
  type EventFilter,
} from '~~/shared/utils/event-filter'
import { ladvAgeClassLabel, ladvDisciplineLabel } from '~~/shared/utils/ladv-labels'

/** Die weiteren Filter für Wettkämpfe. Jede Änderung wirkt sofort auf die Liste dahinter. */
const props = defineProps<{
  filter: EventFilter
  /** Alle geladenen Events, nicht nur die gefilterten. `null`, solange keine Liste da ist. */
  events: readonly EventListEntry[] | null
  /** So viele Events zeigt die Liste gerade, `null` ohne Liste. */
  count: number | null
}>()

const emit = defineEmits<{ change: [filter: EventFilter] }>()

const open = defineModel<boolean>('open', { required: true })

const id = useId()

const available = computed(() => availableCompetitionFilters(props.events ?? []))

function set(changes: Partial<CompetitionFilters>) {
  emit('change', setCompetitionFilters(props.filter, changes))
}

const toOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }))

const toggleGroups = computed(() => ([
  { key: 'raceType', title: 'Untergrund', options: toOptions(eventRaceTypeLabels) },
  { key: 'championshipType', title: 'Meisterschaft', options: toOptions(eventChampionshipLabels) },
  { key: 'priority', title: 'Priorität', options: ['A', 'B', 'C'].map(value => ({ value, label: value })) },
] as const).filter(group => available.value[group.key]))

const ALL = 'all'
const selects = computed(() => ([
  { key: 'discipline', title: 'Disziplin', codes: available.value.disciplines, toLabel: ladvDisciplineLabel },
  { key: 'ageClass', title: 'Altersklasse', codes: available.value.ageClasses, toLabel: ladvAgeClassLabel },
] as const).filter(({ codes }) => codes.length).map(({ key, title, codes, toLabel }) => {
  const value = props.filter[key]
  // Aus der Adresse kann ein Wert kommen, den gerade kein Event hat.
  const values = value && !codes.includes(value) ? [value, ...codes] : codes
  return {
    key,
    title,
    value,
    items: [{ value: ALL, label: 'Alle' }, ...values.map(code => ({ value: code, label: toLabel(code) }))],
  }
}))

const countLabel = computed(() => {
  if (props.count === null) return 'Events anzeigen'
  if (props.count === 0) return 'Keine Events gefunden'
  return props.count === 1 ? '1 Event anzeigen' : `${props.count} Events anzeigen`
})
</script>

<template>
  <AppSheet
    v-model:open="open"
    title="Filter"
  >
    <p class="text-sm text-muted">
      Gelten nur für Wettkämpfe.
    </p>

    <div class="mt-4 mb-2.5 flex flex-col gap-5">
      <div
        v-for="group in toggleGroups"
        :key="group.key"
        role="group"
        :aria-labelledby="`${id}-${group.key}`"
      >
        <p
          :id="`${id}-${group.key}`"
          class="mb-2 text-sm font-semibold text-muted"
        >
          {{ group.title }}
        </p>
        <div class="flex gap-2">
          <UButton
            v-for="option in group.options"
            :key="option.value"
            :label="option.label"
            :aria-pressed="filter[group.key] === option.value"
            color="neutral"
            variant="outline"
            block
            class="h-11 min-w-0 flex-1 text-base font-semibold"
            :class="filter[group.key] === option.value
              ? 'bg-(--accent-bg) text-(--accent-text) ring-primary hover:bg-(--accent-bg) active:bg-(--accent-bg)'
              : 'bg-transparent'"
            @click="set({ [group.key]: filter[group.key] === option.value ? null : option.value })"
          />
        </div>
      </div>

      <div
        v-if="selects.length"
        class="flex gap-2"
      >
        <div
          v-for="select in selects"
          :key="select.key"
          class="min-w-0 flex-1"
        >
          <label
            :for="`${id}-${select.key}`"
            class="mb-2 block text-sm font-semibold text-muted"
          >{{ select.title }}</label>
          <USelect
            :id="`${id}-${select.key}`"
            :model-value="select.value ?? ALL"
            :items="select.items"
            :highlight="!!select.value"
            size="xl"
            class="h-12 w-full"
            :ui="{ content: 'w-auto min-w-(--reka-select-trigger-width) max-w-(--reka-select-content-available-width) lining-nums' }"
            @update:model-value="set({ [select.key]: $event === ALL ? null : $event })"
          />
        </div>
      </div>
    </div>

    <!-- `before`: Die ganze Zeile ist antippbar. -->
    <UCheckbox
      v-if="available.isWrc"
      :model-value="filter.isWrc"
      label="Nur WRC-Events"
      indicator="end"
      size="xl"
      class="min-h-13 items-center border-t border-accented"
      :ui="{ base: 'size-[22px]', label: 'cursor-pointer font-semibold before:absolute before:inset-0' }"
      @update:model-value="set({ isWrc: $event === true })"
    />

    <template #footer>
      <!-- `px-2`: So passt „Keine Events gefunden“ auch bei 360 px. -->
      <div class="flex gap-2">
        <UButton
          label="Zurücksetzen"
          color="neutral"
          variant="ghost"
          class="h-12 shrink-0 px-2 text-base font-bold"
          @click="set(noCompetitionFilters)"
        />
        <UButton
          :label="countLabel"
          block
          class="h-12 min-w-0 flex-1 px-2 text-base font-bold"
          @click="open = false"
        />
      </div>
    </template>
  </AppSheet>
</template>
