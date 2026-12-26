<script setup lang="ts">
import { toggleMemberSort, type MemberFilter } from '~~/shared/utils/member/member-filter'
import { MEMBER_SORTS } from '~~/shared/utils/member/member-sort'

/** Sortierung der Mitglieder. Wirkt sofort und bleibt offen: Ein zweiter Tipp dreht die Richtung um. */
defineProps<{ filter: MemberFilter }>()

defineEmits<{ change: [filter: MemberFilter] }>()

const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <AppSheet
    v-model:open="open"
    title="Sortieren nach"
  >
    <!-- Zeilen über die volle Breite, der Innenabstand des Sheets gilt hier nicht -->
    <div
      role="group"
      aria-label="Sortieren nach"
      class="-mx-4 divide-y divide-accented"
    >
      <button
        v-for="option in MEMBER_SORTS"
        :key="option.value"
        type="button"
        :aria-pressed="filter.sort === option.value"
        class="flex min-h-12 w-full items-center gap-2.5 px-4 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented"
        :class="filter.sort === option.value ? 'text-(--accent-text)' : 'text-default'"
        @click="$emit('change', toggleMemberSort(filter, option.value))"
      >
        <span class="min-w-0 flex-1 font-semibold">{{ option.label }}</span>
        <template v-if="filter.sort === option.value">
          <span class="text-sm text-muted">{{ option[filter.direction] }}</span>
          <UIcon
            name="i-ph-arrows-down-up"
            class="size-[18px] shrink-0"
          />
        </template>
      </button>
    </div>
  </AppSheet>
</template>
