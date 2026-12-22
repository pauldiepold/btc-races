<script setup lang="ts">
/** Platzhalter in der Größe echter Zeilen (`EventListRow`), mit und ohne dritte Zeile. */
const ROWS = [
  { name: 'w-[53%]', place: 'w-[38%]', status: true },
  { name: 'w-[62%]', place: 'w-[47%]', status: false },
  { name: 'w-[49%]', place: 'w-[34%]', status: true },
  { name: 'w-[58%]', place: 'w-[43%]', status: false },
  { name: 'w-[53%]', place: 'w-[38%]', status: true },
  { name: 'w-[77%]', place: 'w-[62%]', status: true },
  { name: 'w-[49%]', place: 'w-[34%]', status: false },
  { name: 'w-[62%]', place: 'w-[47%]', status: true },
]
</script>

<template>
  <div
    role="status"
    aria-label="Events werden geladen"
  >
    <div class="flex h-[39px] items-center border-b border-default px-4 pt-1">
      <USkeleton class="h-3.5 w-23 rounded-sm" />
    </div>
    <div
      v-for="(row, i) in ROWS"
      :key="i"
      class="flex gap-3.5 border-b border-default px-4 pt-3"
      :class="row.status ? 'h-[99px]' : 'h-[70px]'"
    >
      <div class="flex w-[34px] shrink-0 flex-col items-center gap-2 pt-[3px]">
        <USkeleton class="h-[11px] w-5 rounded-sm" />
        <USkeleton class="h-5 w-7 rounded-sm" />
      </div>
      <div class="min-w-0 flex-1 pt-1">
        <USkeleton
          class="h-[15px] rounded-sm"
          :class="row.name"
        />
        <USkeleton
          class="mt-[11px] h-3 rounded-sm"
          :class="row.place"
        />
        <USkeleton
          v-if="row.status"
          class="mt-2.5 h-[18px] w-24 rounded-sm"
        />
      </div>
    </div>
  </div>
</template>
