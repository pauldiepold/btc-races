<script setup lang="ts">
import type { MemberAdminOverviewItem } from '~~/shared/types/members'
import type { MemberFilter } from '~~/shared/utils/member/member-filter'
import { inactiveMatchesLabel, memberCountLabel } from '~~/shared/utils/member/member-list'
import { MEMBER_SORTS } from '~~/shared/utils/member/member-sort'

/**
 * Mitglieder als Zeilen, darüber Trefferzahl und Sortierung, samt Platzhaltern, Ladefehler und
 * leerer Liste. Klebt etwas über ihr, setzt die Seite dessen Unterkante als `--member-list-top`.
 */
const props = defineProps<{
  /** Schon gefiltert und sortiert. `null`, solange keine Liste da ist. */
  members: MemberAdminOverviewItem[] | null
  /** Aus `useToday`, für „Login gestern“ */
  today: Date
  /** Der Button über der Liste nennt die Sortierung. */
  filter: MemberFilter
  /** So viele Inaktive passen auch zur Suche, siehe `hiddenInactiveCount`. */
  hiddenInactive: number
  /** Laden fehlgeschlagen, zählt nur ohne Liste. */
  failed: boolean
}>()

const emit = defineEmits<{
  select: [member: MemberAdminOverviewItem]
  openSort: []
  /** Tipp auf den Hinweis: auch Inaktive zeigen. */
  showInactive: []
  resetFilter: []
  retry: []
}>()

const withPush = computed(() => props.members?.filter(member => member.pushDeviceCount).length ?? 0)
const sort = computed(() => MEMBER_SORTS.find(({ value }) => value === props.filter.sort)!)

const sortButton = useTemplateRef('sortButton')

async function showInactive() {
  emit('showInactive')
  await nextTick()
  // Der Hinweis ist weg, der Fokus geht an den Anfang der Liste.
  sortButton.value?.focus({ preventScroll: true })
}
</script>

<template>
  <div class="scroll-mt-(--member-list-top)">
    <template v-if="members?.length">
      <div class="flex min-h-10 items-center justify-between gap-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-sm lg:px-4">
        <p class="min-w-0 text-muted">
          <span class="font-semibold text-default">{{ memberCountLabel(members.length) }}</span> · {{ withPush }} mit Push
        </p>
        <!-- `after`: Tippfläche von 44 px -->
        <button
          ref="sortButton"
          type="button"
          aria-haspopup="dialog"
          :aria-label="`Sortierung: ${sort.label}, ${sort[filter.direction]}`"
          class="relative -mr-2 flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2 font-semibold text-default transition-colors after:absolute after:inset-x-0 after:-inset-y-1 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented"
          @click="$emit('openSort')"
        >
          {{ sort.label }}
          <UIcon
            :name="filter.direction === 'asc' ? 'i-ph-sort-ascending' : 'i-ph-sort-descending'"
            class="size-[18px] shrink-0"
          />
        </button>
      </div>
      <!-- `scroll-mt` auch an den Zeilen: Mit Tastatur angesteuerte bleiben nicht unter dem Klebenden liegen. -->
      <ul>
        <li
          v-for="(member, i) in members"
          :key="member.id"
        >
          <MemberListRow
            :member="member"
            :today="today"
            :divider="i < members.length - 1"
            class="scroll-mt-(--member-list-top)"
            @click="$emit('select', member)"
          />
        </li>
      </ul>
      <div
        v-if="hiddenInactive"
        class="flex justify-center px-4 py-3"
      >
        <UButton
          :label="inactiveMatchesLabel(hiddenInactive)"
          color="neutral"
          variant="outline"
          class="h-11 bg-transparent px-4 text-base font-semibold"
          @click="showInactive"
        />
      </div>
    </template>

    <AppEmptyState
      v-else-if="members"
      accent
      icon="i-ph-users"
      title="Keine Mitglieder gefunden"
    >
      <UButton
        v-if="hiddenInactive"
        :label="inactiveMatchesLabel(hiddenInactive)"
        class="h-11 px-4 text-base font-bold"
        @click="showInactive"
      />
      <UButton
        label="Suche und Filter zurücksetzen"
        :color="hiddenInactive ? 'neutral' : 'primary'"
        :variant="hiddenInactive ? 'outline' : 'solid'"
        class="h-11 px-4 text-base"
        :class="hiddenInactive ? 'bg-transparent font-semibold' : 'font-bold'"
        @click="$emit('resetFilter')"
      />
    </AppEmptyState>

    <AppEmptyState
      v-else-if="failed"
      role="alert"
      icon="i-ph-wifi-slash"
      title="Mitglieder konnten nicht geladen werden"
      description="Prüfe deine Verbindung und versuche es noch einmal."
    >
      <UButton
        label="Erneut versuchen"
        class="h-11 px-4 text-base font-bold"
        @click="$emit('retry')"
      />
    </AppEmptyState>

    <MemberListSkeleton v-else />
  </div>
</template>
