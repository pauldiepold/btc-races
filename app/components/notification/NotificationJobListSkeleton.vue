<script setup lang="ts">
/** Platzhalter der Versand-Liste in der Größe echter Zeilen (`NotificationJobRow`), samt dem Tag darüber. */
const ROWS = [
  { type: 'w-[34%]', details: 'w-[48%]' },
  { type: 'w-[44%]', details: 'w-[40%]' },
  { type: 'w-[30%]', details: 'w-[56%]' },
  { type: 'w-[50%]', details: 'w-[44%]' },
  { type: 'w-[38%]', details: 'w-[52%]' },
  { type: 'w-[42%]', details: 'w-[36%]' },
  { type: 'w-[32%]', details: 'w-[50%]' },
]
</script>

<template>
  <div
    role="status"
    aria-label="Versand wird geladen"
    class="pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:px-4"
  >
    <div class="flex h-[34px] items-center pt-3.5">
      <USkeleton class="h-3 w-14 rounded-sm" />
    </div>
    <!-- Zeilenhöhen 23 und 20 px, wie in der echten Zeile -->
    <div
      v-for="(row, i) in ROWS"
      :key="i"
      class="py-3.5"
      :class="{ 'border-b border-accented': i < ROWS.length - 1 }"
    >
      <div class="flex h-[23px] items-center justify-between">
        <USkeleton
          class="h-[15px] rounded-sm"
          :class="row.type"
        />
        <USkeleton class="h-3 w-9 rounded-sm" />
      </div>
      <div class="mt-0.5 flex h-5 items-center">
        <USkeleton
          class="h-3 rounded-sm"
          :class="row.details"
        />
      </div>
    </div>
  </div>
</template>
