<script setup lang="ts">
import type { MemberAdminOverviewItem } from '~~/shared/types/members'
import { filterMembers } from '~~/shared/utils/member-filter'
import { sortMembers } from '~~/shared/utils/member-sort'

definePageMeta({ title: 'Mitglieder', layout: 'subpage' })

useHead({ title: 'Mitglieder | Berlin Track Club' })

const back = useBackLink({ to: '/profil', label: 'Profil' })

const { loaded, members, today, status, refresh } = useMemberList()
const { filter, change: changeFilter, search, sheetOpen } = useMemberFilter(useTemplateRef('list'))

// ─── Filter bis #416 ──────────────────────────────────────────────────────────
// Rolle, Push und Sync gelten nur auf dieser Seite und stehen noch nicht in der Adresse.
const ALL = 'all'
const role = ref(ALL)
const push = ref(ALL)
const sync = ref(ALL)

const selects = [
  { label: 'Rolle', model: role, items: [
    { value: ALL, label: 'Alle' },
    { value: 'member', label: 'Mitglied' },
    { value: 'admin', label: 'Admin' },
    { value: 'superuser', label: 'Superuser' },
  ] },
  { label: 'Push', model: push, items: [
    { value: ALL, label: 'Alle' },
    { value: 'on', label: 'An' },
    { value: 'off', label: 'Aus' },
  ] },
  { label: 'Campai-Sync', model: sync, items: [
    { value: ALL, label: 'Alle' },
    { value: 'synced', label: 'Aktuell' },
    { value: 'stale', label: 'Veraltet' },
    { value: 'never', label: 'Nie' },
  ] },
]

const matchesSelects = (member: MemberAdminOverviewItem) =>
  (role.value === ALL || member.role === role.value)
  && (push.value === ALL || (push.value === 'on') === (member.pushDeviceCount > 0))
  && (sync.value === ALL || member.syncState === sync.value)

/** Die Sortierung bleibt. */
function resetFilter() {
  selects.forEach(({ model }) => model.value = ALL)
  search.value = null
}

const visibleMembers = computed(() => members.value
  ? sortMembers(filterMembers(members.value, filter.value).filter(matchesSelects), filter.value.sort, filter.value.direction)
  : null)

// ─── Sheets ───────────────────────────────────────────────────────────────────
const sortOpen = ref(false)
const selected = shallowRef<MemberAdminOverviewItem | null>(null)
const memberOpen = ref(false)

// Auch beim Sheet zur Person muss die Adresse warten: Die Suche kann noch auf ihre Verzögerung warten.
watch(() => sortOpen.value || memberOpen.value, open => sheetOpen.value = open)

async function openMember(member: MemberAdminOverviewItem) {
  selected.value = member
  // Das Sheet erst für diese Person einhängen, dann öffnen.
  await nextTick()
  memberOpen.value = true
}

await loaded
</script>

<template>
  <div class="[--member-list-top:var(--app-top-bar-height)] lg:[--member-list-top:calc(var(--ui-header-height)+3.75rem)]">
    <!-- Über der Liste (`--member-list-top`) kleben mobil die Kopfleiste, am Desktop Kopfnavigation und Suche. -->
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

    <!-- Den Leerraum für Navigation und sicheren Rand bringt app.vue mit. -->
    <div class="mx-auto w-full max-w-(--app-column-width) lg:pb-14">
      <!-- Die Schnellfilter kommen mit #416, bis dahin zeigt die Leiste nur am Desktop das Suchfeld. -->
      <AppFilterBar
        :options="[]"
        options-label="Schnellfilter"
        :selected="null"
        :search="filter.search"
        search-label="Mitglieder suchen"
        search-placeholder="Name oder E-Mail"
        @update:search="changeFilter({ ...filter, search: $event })"
      />

      <div class="grid grid-cols-3 gap-2 pt-3 pr-[max(1rem,env(safe-area-inset-right))] pb-1 pl-[max(1rem,env(safe-area-inset-left))] lg:px-4 lg:pt-1">
        <UFormField
          v-for="{ label, model, items } in selects"
          :key="label"
          :label="label"
          class="min-w-0"
          :ui="{ label: 'text-sm font-semibold text-muted' }"
        >
          <USelect
            v-model="model.value"
            :items="items"
            class="h-11 w-full lg:h-9"
          />
        </UFormField>
      </div>

      <MemberList
        ref="list"
        :members="visibleMembers"
        :today="today"
        :filter="filter"
        :failed="status === 'error'"
        @select="openMember"
        @open-sort="sortOpen = true"
        @reset-filter="resetFilter"
        @retry="refresh()"
      />
    </div>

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
    />
  </div>
</template>
