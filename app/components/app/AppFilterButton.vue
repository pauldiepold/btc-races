<script setup lang="ts">
/** Öffnet das Filter-Sheet einer Liste: mobil nur das Icon (44 × 44 px), am Desktop mit Text. */
defineProps<{
  /** Für Screenreader, etwa „Weitere Filter“ */
  label: string
  /** So viele Filter aus dem Sheet sind gesetzt. */
  count: number
}>()
</script>

<template>
  <button
    type="button"
    aria-haspopup="dialog"
    :aria-label="count ? `${label}, ${count} aktiv` : label"
    class="relative flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-default transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none lg:h-9 lg:w-auto lg:gap-1.5 lg:rounded-md lg:px-2.5 lg:hover:bg-muted"
  >
    <UIcon
      name="i-ph-sliders-horizontal"
      class="size-6 shrink-0 lg:size-[18px]"
    />
    <span class="max-lg:hidden">Filter</span>
    <span
      v-if="count"
      class="h-[18px] min-w-[18px] rounded-full bg-primary px-1 text-center font-display text-xs leading-[18px] font-bold text-on-primary max-lg:absolute max-lg:top-[3px] max-lg:right-px"
    >{{ count }}</span>
  </button>
</template>
