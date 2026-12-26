<script setup lang="ts">
import type { EventRowDetail } from '~~/shared/utils/event/event-list'

/** Angaben einer Event-Zeile, mit Punkten getrennt. Umbruch nur zwischen den Angaben und in Aufzählungen, der Punkt bleibt am Zeilenende. */
defineProps<{ details: readonly EventRowDetail[] }>()

const DETAIL_CLASSES: Record<EventRowDetail['tone'], string> = {
  muted: '',
  negative: 'font-semibold text-(--status-negative)',
  warning: 'font-semibold text-(--status-tentative)',
  strong: 'font-semibold text-default',
}
</script>

<template>
  <span class="wrap-break-word">
    <template
      v-for="(detail, i) in details"
      :key="i"
    ><span :class="{ 'whitespace-nowrap': !detail.breakable }"><UIcon
      v-if="detail.check"
      name="i-ph-check"
      class="mr-1 size-[15px] align-[-2px]"
    /><span :class="DETAIL_CLASSES[detail.tone]">{{ detail.text }}</span>{{ i < details.length - 1 ? '\u00A0·' : '' }}</span>{{ ' ' }}</template>
  </span>
</template>
