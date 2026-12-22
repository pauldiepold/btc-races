<script setup lang="ts">
import {
  activeCompetitionFilters,
  noCompetitionFilters,
  setCompetitionFilters,
  type CompetitionFilters,
  type EventFilter,
} from '~~/shared/utils/event-filter'

/**
 * Gesetzte weitere Filter, einzeln zum Entfernen. Klebt bei `--event-filters-top` und muss
 * dafür direkt in der Spalte der Liste liegen. Die Zeile bricht um, deshalb meldet sie ihre
 * Höhe; ohne Filter ist sie 0.
 */
const props = defineProps<{
  filter: EventFilter
  /** Bekommt den Fokus, wenn der letzte Filter weg ist. Ein Textfeld öffnete mobil die Tastatur. */
  returnFocus: () => HTMLElement | null | undefined
}>()

const emit = defineEmits<{ change: [filter: EventFilter] }>()

const height = defineModel<number>('height', { required: true })

const active = computed(() => activeCompetitionFilters(props.filter)
  .map(key => ({ key, label: competitionFilterLabel(props.filter, key) })))

const row = useTemplateRef<HTMLElement>('row')

function measure() {
  if (row.value) height.value = row.value.offsetHeight
}

// Gleich nach dem Rendern: `useEventFilter` richtet danach den Listenanfang aus.
watch(active, measure, { flush: 'post' })

let resizeObserver: ResizeObserver | undefined
onMounted(() => {
  measure()
  resizeObserver = new ResizeObserver(measure)
  resizeObserver.observe(row.value!)
})
onBeforeUnmount(() => resizeObserver?.disconnect())

async function remove(key: keyof CompetitionFilters, index: number) {
  emit('change', setCompetitionFilters(props.filter, { [key]: noCompetitionFilters[key] }))
  await nextTick()
  // Der Button ist weg, der Fokus soll möglichst in der Zeile bleiben.
  const buttons = row.value?.querySelectorAll('button')
  const target = buttons?.length ? buttons[Math.min(index, buttons.length - 1)] : props.returnFocus()
  target?.focus({ preventScroll: true })
}
</script>

<template>
  <div
    ref="row"
    class="sticky top-(--event-filters-top) z-20 flow-root bg-default"
  >
    <!-- 34 px je Zeile sichtbar, die Tippfläche ragt unten über den Rand hinaus. -->
    <ul
      v-if="active.length"
      aria-label="Aktive Filter"
      class="-mb-2.5 flex flex-wrap gap-x-3.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:px-4"
    >
      <li
        v-for="({ key, label }, index) in active"
        :key="key"
      >
        <button
          type="button"
          :aria-label="`${label} entfernen`"
          class="flex h-11 items-center gap-1.5 rounded-md pb-3 text-sm font-semibold text-(--accent-text) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary lg:pb-4"
          @click="remove(key, index)"
        >
          {{ label }}
          <UIcon
            name="i-ph-x"
            class="size-3.5 shrink-0"
          />
        </button>
      </li>
    </ul>
  </div>
</template>
