<script setup lang="ts">
/** Platzhalter der Seite „System“, so hoch wie die Zeilen des ersten Abschnitts (`app/pages/admin/system.vue`). */
const ROWS = ['w-[38%]', 'w-[32%]', 'w-[36%]']
</script>

<template>
  <div
    role="status"
    aria-label="System wird geladen"
    class="pt-4"
  >
    <div class="flex h-5.5 items-center px-4">
      <USkeleton class="h-3 w-[40%] rounded-sm" />
    </div>
    <div
      v-for="(title, i) in ROWS"
      :key="title"
      class="flex h-18 gap-3.5 px-4"
    >
      <USkeleton class="mt-4 size-[22px] shrink-0 rounded-full" />
      <div
        class="flex min-w-0 flex-1 gap-3.5"
        :class="{ 'border-t border-accented': i }"
      >
        <div class="min-w-0 flex-1 pt-4.5">
          <USkeleton
            class="h-[15px] rounded-sm"
            :class="title"
          />
          <USkeleton class="mt-2.5 h-3 w-[60%] rounded-sm" />
        </div>
        <USkeleton class="mt-3.5 h-9 w-26 shrink-0 rounded-md" />
      </div>
    </div>
  </div>
</template>
