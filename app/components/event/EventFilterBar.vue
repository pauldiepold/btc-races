<script setup lang="ts">
import { activeCompetitionFilters, toggleEventCategory, type EventFilter } from '~~/shared/utils/event-filter'
import { EVENT_CATEGORIES } from '~~/shared/utils/registration'

/**
 * Filter nach Event-Art und der Weg zu den weiteren Filtern: mobil schwebend über der
 * Navigation, am Desktop eine Zeile mit Suchfeld, die unter dem Header klebt. Muss dafür direkt in der
 * Spalte der Liste liegen. Gäste sehen nur Wettkämpfe: Ihnen fehlt die Art, und mobil sitzt ihr
 * Filter-Icon in der Kopfleiste. Den Leerraum am Seitenende (mobil) und `--event-filters-top`
 * (Desktop) stellt die Seite ein.
 */
const props = defineProps<{ filter: EventFilter }>()

const emit = defineEmits<{ change: [filter: EventFilter], openSheet: [] }>()

const { loggedIn } = useUserSession()

const searchField = useTemplateRef('searchField')

function clearSearch() {
  emit('change', { ...props.filter, search: '' })
  searchField.value?.inputRef?.focus()
}

const filterButton = useTemplateRef('filterButton')
defineExpose({
  /** Ziel für den Fokus, wenn der letzte weitere Filter entfernt ist. */
  focusTarget: () => filterButton.value?.$el as HTMLElement | undefined,
})

const { visible: navVisible, typing } = useNavBarVisibility()
</script>

<template>
  <AppFloating
    :raised="navVisible"
    :away="typing"
    class="z-30 px-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))] lg:pointer-events-auto lg:sticky lg:top-(--ui-header-height) lg:bottom-auto lg:bg-default lg:px-4"
    :class="loggedIn ? '' : 'max-lg:hidden'"
  >
    <div class="pointer-events-auto flex h-12 w-full max-w-(--app-column-width) items-center rounded-full p-px max-lg:floating-surface lg:h-15 lg:gap-2 lg:p-0">
      <div
        v-if="loggedIn"
        role="group"
        aria-label="Art"
        class="flex flex-auto items-center lg:flex-none lg:gap-1.5"
      >
        <button
          v-for="category in EVENT_CATEGORIES"
          :key="category"
          type="button"
          :aria-pressed="filter.category === category"
          class="flex h-11 flex-auto items-center justify-center gap-[5px] rounded-full px-1.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none lg:h-9 lg:flex-none lg:gap-1.5 lg:rounded-md lg:border lg:px-[11px]"
          :class="filter.category === category
            ? 'bg-(--accent-bg-strong) text-(--accent-text) lg:border-primary lg:bg-(--accent-bg)'
            : 'text-default lg:border-accented lg:hover:bg-muted'"
          @click="$emit('change', toggleEventCategory(filter, category))"
        >
          <UIcon
            :name="eventCategoryIcons[category]"
            class="size-4 shrink-0 lg:size-[17px]"
          />
          {{ eventCategoryLabels[category] }}
        </button>
      </div>
      <span
        v-if="loggedIn"
        aria-hidden="true"
        class="mx-0.5 h-5 shrink-0 border-l border-accented lg:hidden"
      />
      <EventFilterButton
        ref="filterButton"
        :count="activeCompetitionFilters(filter).length"
        @click="$emit('openSheet')"
      />
      <!-- Mobil sitzt die Suche in der Kopfleiste. -->
      <UInput
        ref="searchField"
        :model-value="filter.search"
        type="search"
        icon="i-ph-magnifying-glass"
        aria-label="Events suchen"
        placeholder="Name oder Ort"
        class="min-w-0 flex-1 max-lg:hidden"
        :ui="{ base: 'h-9 text-sm [&::-webkit-search-cancel-button]:hidden', leadingIcon: 'size-[18px] text-muted', trailing: 'pe-0' }"
        @update:model-value="$emit('change', { ...filter, search: $event ?? '' })"
      >
        <template
          v-if="filter.search"
          #trailing
        >
          <UButton
            icon="i-ph-x"
            aria-label="Suche leeren"
            color="neutral"
            variant="link"
            size="sm"
            class="size-9 justify-center"
            @click="clearSearch"
          />
        </template>
      </UInput>
    </div>
  </AppFloating>
</template>
