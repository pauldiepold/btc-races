<script setup lang="ts">
/** Platzhalter der Orte in der Größe echter Zeilen (`app/pages/admin/orte.vue`). */
const ROWS = ['w-[52%]', 'w-[38%]', 'w-[61%]', 'w-[45%]']
</script>

<template>
  <div
    role="status"
    aria-label="Orte werden geladen"
  >
    <div class="flex h-16 items-center px-4 lg:h-9">
      <USkeleton class="h-3 w-[80%] rounded-sm" />
    </div>
    <div class="divide-y divide-accented border-y border-accented">
      <div
        v-for="width in ROWS"
        :key="width"
        class="flex h-17 flex-col justify-center gap-2.5 px-4"
      >
        <USkeleton
          class="h-[15px] rounded-sm"
          :class="width"
        />
        <USkeleton class="h-3 w-[70%] rounded-sm" />
      </div>
    </div>
  </div>
</template>
