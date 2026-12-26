<script setup lang="ts">
import {
  activeMemberFilters,
  activeQuickFilters,
  MEMBER_QUICK_FILTERS,
  toggleMemberFilter,
  type MemberFilter,
  type MemberQuickFilterKey,
} from '~~/shared/utils/member/member-filter'

/** Schnellfilter der Mitglieder, der Weg zu allen Filtern und am Desktop die Suche, siehe `AppFilterBar`. */
const props = defineProps<{ filter: MemberFilter }>()

const emit = defineEmits<{ change: [filter: MemberFilter], openSheet: [] }>()

const options = MEMBER_QUICK_FILTERS.map(({ key, label }) => ({ value: key, label }))

function toggle(key: MemberQuickFilterKey) {
  emit('change', toggleMemberFilter(props.filter, key, MEMBER_QUICK_FILTERS.find(quick => quick.key === key)!.value))
}

const filterButton = useTemplateRef('filterButton')
defineExpose({
  /** Ziel für den Fokus, wenn der letzte Filter entfernt ist. */
  focusTarget: () => filterButton.value?.$el as HTMLElement | undefined,
})
</script>

<template>
  <AppFilterBar
    :options="options"
    options-label="Schnellfilter"
    :selected="activeQuickFilters(filter)"
    :search="filter.search"
    search-label="Mitglieder suchen"
    search-placeholder="Name oder E-Mail"
    @toggle="toggle"
    @update:search="$emit('change', { ...filter, search: $event })"
  >
    <AppFilterButton
      ref="filterButton"
      label="Alle Filter"
      :count="activeMemberFilters(filter).length"
      @click="$emit('openSheet')"
    />
  </AppFilterBar>
</template>
