<script setup lang="ts">
/** Platzhalter der Mitglieder-Liste in der Größe echter Zeilen (`MemberListRow`), samt der Zeile mit der Trefferzahl. */
const ROWS = [
  { name: 'w-[62%]', details: 'w-[56%]' },
  { name: 'w-[40%]', details: 'w-[42%]' },
  { name: 'w-[46%]', details: 'w-[70%]' },
  { name: 'w-[38%]', details: 'w-[60%]' },
  { name: 'w-[50%]', details: 'w-[34%]' },
  { name: 'w-[42%]', details: 'w-[58%]' },
  { name: 'w-[48%]', details: 'w-[52%]' },
  { name: 'w-[36%]', details: 'w-[64%]' },
]
</script>

<template>
  <div
    role="status"
    aria-label="Mitglieder werden geladen"
  >
    <div class="flex h-10 items-center justify-between pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:px-4">
      <USkeleton class="h-3 w-44 rounded-sm" />
      <USkeleton class="h-3 w-16 rounded-sm" />
    </div>
    <div
      v-for="(row, i) in ROWS"
      :key="i"
      class="flex items-center gap-3.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:px-4"
    >
      <USkeleton class="size-10 shrink-0 rounded-full" />
      <!-- Zeilenhöhen 23 und 20 px, wie in der echten Zeile -->
      <div
        class="min-w-0 flex-1 py-3.5"
        :class="{ 'border-b border-accented': i < ROWS.length - 1 }"
      >
        <div class="flex h-[23px] items-center">
          <USkeleton
            class="h-[15px] rounded-sm"
            :class="row.name"
          />
        </div>
        <div class="flex h-5 items-center">
          <USkeleton
            class="h-3 rounded-sm"
            :class="row.details"
          />
        </div>
      </div>
    </div>
  </div>
</template>
