<script setup lang="ts">
import type { MemberAdminOverviewItem } from '~~/shared/types/members'
import { activeMemberFilters, filterMembers, hiddenInactiveCount, noMemberFilters } from '~~/shared/utils/member/member-filter'
import { sortMembers } from '~~/shared/utils/member/member-sort'

definePageMeta({ title: 'Mitglieder', layout: 'subpage' })

useHead({ title: 'Mitglieder | Berlin Track Club' })

const back = useBackLink({ to: '/profil', label: 'Profil' })

const { loaded, members, today, status, refresh, update } = useMemberList()
const { filter, change: changeFilter, search, sheetOpen } = useMemberFilter(useTemplateRef('list'))

const filterBar = useTemplateRef('filterBar')
const activeFilters = computed(() => activeMemberFilters(filter.value))
const activeFiltersHeight = ref(0)

/** Filter und Suche, die Sortierung bleibt. */
function resetFilter() {
  changeFilter({ ...filter.value, ...noMemberFilters, search: '' })
  // Schließt das leere Suchfeld in der Kopfleiste.
  search.value = null
}

const visibleMembers = computed(() => members.value
  ? sortMembers(filterMembers(members.value, filter.value, today.value), filter.value.sort, filter.value.direction)
  : null)
const hiddenInactive = computed(() => hiddenInactiveCount(members.value ?? [], filter.value, today.value))

// ─── Sheets ───────────────────────────────────────────────────────────────────
const filterOpen = ref(false)
const sortOpen = ref(false)
const selectedId = ref<number | null>(null)
const selected = computed(() => members.value?.find(member => member.id === selectedId.value) ?? null)
const memberOpen = ref(false)

// Auch bei Sortierung und Person muss die Adresse warten: Die Suche kann noch auf ihre Verzögerung warten.
watch(() => filterOpen.value || sortOpen.value || memberOpen.value, open => sheetOpen.value = open)

async function openMember(member: MemberAdminOverviewItem) {
  selectedId.value = member.id
  // Das Sheet erst für diese Person einhängen, dann öffnen.
  await nextTick()
  memberOpen.value = true
}

await loaded
</script>

<template>
  <div
    class="[--member-filters-top:var(--app-top-bar-height)] lg:[--member-filters-top:calc(var(--ui-header-height)+3.75rem)]"
    :style="{ '--member-list-top': `calc(var(--member-filters-top) + ${activeFiltersHeight}px)` }"
  >
    <!--
      Über der Liste kleben mobil die Kopfleiste, am Desktop Kopfnavigation und Filterzeile
      (`--member-filters-top`), darunter die gesetzten Filter (`--member-list-top`).
    -->
    <AppTopBar
      v-model:search="search"
      title="Mitglieder"
      large-title
      :back-label="back.label.value"
      :back-to="back.to.value"
      search-label="Mitglieder suchen"
      search-placeholder="Name oder E-Mail"
      @back="back.goBack"
    >
      <template #actions="{ openSearch }">
        <AppTopBarButton
          icon="i-ph-magnifying-glass"
          label="Suchen"
          @click="openSearch"
        />
      </template>
    </AppTopBar>

    <!-- Leerraum am Seitenende, mobil für die Filterleiste. Den für Navigation und sicheren Rand bringt app.vue mit. -->
    <div class="mx-auto w-full max-w-(--app-column-width) pb-14">
      <MemberFilterBar
        ref="filterBar"
        :filter="filter"
        @change="changeFilter"
        @open-sheet="filterOpen = true"
      />
      <AppActiveFilters
        v-model:height="activeFiltersHeight"
        :filters="activeFilters"
        :return-focus="() => filterBar?.focusTarget()"
        class="top-(--member-filters-top)"
        @remove="changeFilter({ ...filter, [$event]: noMemberFilters[$event] })"
      />
      <MemberList
        ref="list"
        :members="visibleMembers"
        :today="today"
        :filter="filter"
        :hidden-inactive="hiddenInactive"
        :failed="status === 'error'"
        @select="openMember"
        @open-sort="sortOpen = true"
        @show-inactive="changeFilter({ ...filter, membershipStatus: 'all' })"
        @reset-filter="resetFilter"
        @retry="refresh()"
      />
    </div>

    <MemberFilterSheet
      v-model:open="filterOpen"
      :filter="filter"
      :count="visibleMembers?.length ?? null"
      @change="changeFilter"
    />
    <MemberSortSheet
      v-model:open="sortOpen"
      :filter="filter"
      @change="changeFilter"
    />
    <MemberSheet
      v-if="selected"
      :key="selected.id"
      v-model:open="memberOpen"
      :member="selected"
      @roles-changed="update()"
    />
  </div>
</template>
