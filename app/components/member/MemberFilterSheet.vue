<script setup lang="ts">
import { MEMBER_FILTERS, noMemberFilters, toggleMemberFilter, type MemberFilter, type MemberFilterKey } from '~~/shared/utils/member-filter'
import { memberCountLabel } from '~~/shared/utils/member-list'

/** Alle Filter der Mitglieder. Jede Änderung wirkt sofort auf die Liste dahinter. */
const props = defineProps<{
  filter: MemberFilter
  /** So viele Mitglieder zeigt die Liste gerade, `null` ohne Liste. */
  count: number | null
}>()

defineEmits<{ change: [filter: MemberFilter] }>()

const open = defineModel<boolean>('open', { required: true })

/** Zwei kurze Filter teilen sich eine Zeile, damit weniger zu scrollen ist. */
const HALF_WIDTH: readonly MemberFilterKey[] = ['startpass', 'push']

const countLabel = computed(() => {
  if (props.count === null) return 'Mitglieder anzeigen'
  // Ohne „gefunden“: Das wäre neben „Zurücksetzen“ bei 360 px zu lang.
  return props.count ? `${memberCountLabel(props.count)} anzeigen` : 'Keine Mitglieder'
})
</script>

<template>
  <AppSheet
    v-model:open="open"
    title="Filter"
  >
    <div class="mt-1 mb-2.5 grid grid-cols-2 gap-x-4 gap-y-5">
      <AppFilterGroup
        v-for="{ key, title, options } in MEMBER_FILTERS"
        :key="key"
        :title="title"
        :options="options"
        :selected="filter[key]"
        :class="HALF_WIDTH.includes(key) ? '' : 'col-span-2'"
        @toggle="$emit('change', toggleMemberFilter(filter, key, $event))"
      />
    </div>

    <template #footer>
      <div class="flex gap-2">
        <!-- Suche und Sortierung bleiben. -->
        <UButton
          label="Zurücksetzen"
          color="neutral"
          variant="ghost"
          class="h-12 shrink-0 px-2 text-base font-bold"
          @click="$emit('change', { ...filter, ...noMemberFilters })"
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
