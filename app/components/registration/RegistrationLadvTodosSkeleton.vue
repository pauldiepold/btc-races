<script setup lang="ts">
/** Platzhalter der LADV-Todos in der Größe echter Abschnitte (`app/pages/admin/ladv-todos.vue`). */
const SECTIONS = [
  { name: 'w-[70%]', people: ['w-[38%]', 'w-[34%]', 'w-[42%]'] },
  { name: 'w-[58%]', people: ['w-[33%]', 'w-[37%]'] },
  { name: 'w-[64%]', people: ['w-[36%]', 'w-[40%]'] },
]
</script>

<template>
  <div
    role="status"
    aria-label="LADV-Todos werden geladen"
  >
    <div
      v-for="(section, i) in SECTIONS"
      :key="i"
      class="pb-1 not-first:mt-3 not-first:border-t not-first:border-accented"
    >
      <div class="flex h-20.5 gap-3.5 px-4 pt-4.5">
        <div class="flex w-10 shrink-0 flex-col items-center gap-2 pt-[3px]">
          <USkeleton class="h-[11px] w-5 rounded-sm" />
          <USkeleton class="h-5 w-7 rounded-sm" />
          <USkeleton class="h-[11px] w-6 rounded-sm" />
        </div>
        <div class="min-w-0 flex-1 pt-1">
          <USkeleton
            class="h-[15px] rounded-sm"
            :class="section.name"
          />
          <USkeleton class="mt-2.5 h-3 w-[45%] rounded-sm" />
        </div>
      </div>
      <div
        v-for="(person, j) in section.people"
        :key="j"
        class="flex h-17 items-center gap-3.5 px-4"
      >
        <USkeleton class="size-10 shrink-0 rounded-full" />
        <div
          class="flex h-full min-w-0 flex-1 flex-col justify-center gap-2.5"
          :class="{ 'border-t border-accented': j }"
        >
          <USkeleton
            class="h-[15px] rounded-sm"
            :class="person"
          />
          <USkeleton class="h-3 w-[60%] rounded-sm" />
        </div>
      </div>
    </div>
  </div>
</template>
