<script setup lang="ts">
/** Platzhalter in der Größe echter Zeilen (`EventListRow`), mit und ohne dritte Zeile und Status-Icon. */
const ROWS = [
  { name: 'w-[53%]', place: 'w-[38%]', details: true, status: true },
  { name: 'w-[62%]', place: 'w-[47%]', details: false, status: false },
  { name: 'w-[49%]', place: 'w-[34%]', details: true, status: false },
  { name: 'w-[58%]', place: 'w-[43%]', details: false, status: true },
  { name: 'w-[53%]', place: 'w-[38%]', details: true, status: true },
  { name: 'w-[77%]', place: 'w-[62%]', details: true, status: false },
  { name: 'w-[49%]', place: 'w-[34%]', details: false, status: true },
  { name: 'w-[62%]', place: 'w-[47%]', details: true, status: false },
]
</script>

<template>
  <div
    role="status"
    aria-label="Events werden geladen"
  >
    <div class="flex h-[38px] items-center px-4 pt-3">
      <USkeleton class="h-3.5 w-23 rounded-sm" />
    </div>
    <div
      v-for="(row, i) in ROWS"
      :key="i"
      class="flex gap-3.5 px-4"
      :class="row.details ? 'h-24' : 'h-18'"
    >
      <div class="flex w-[34px] shrink-0 flex-col items-center gap-2 pt-4">
        <USkeleton class="h-[11px] w-5 rounded-sm" />
        <USkeleton class="h-5 w-7 rounded-sm" />
      </div>
      <div
        class="relative min-w-0 flex-1 pt-[17px]"
        :class="{ 'border-b border-default': i < ROWS.length - 1 }"
      >
        <USkeleton
          class="h-[15px] rounded-sm"
          :class="row.name"
        />
        <USkeleton
          v-if="row.status"
          class="absolute top-[14.5px] right-0 size-5 rounded-full"
        />
        <USkeleton
          class="mt-2.5 h-3 rounded-sm"
          :class="row.place"
        />
        <USkeleton
          v-if="row.details"
          class="mt-2 h-5 w-24 rounded-sm"
        />
      </div>
    </div>
  </div>
</template>
