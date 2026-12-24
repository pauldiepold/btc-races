<script setup lang="ts">
/** Platzhalter in der Größe echter Zeilen (`ThreadListRow`) mit einzeiligem Titel. Welche Zeile ein Event ist, steht noch nicht fest. */
const ROWS = [
  { title: 'w-[72%]', preview: 'w-[60%]' },
  { title: 'w-[58%]', preview: 'w-[80%]' },
  { title: 'w-[64%]', preview: 'w-[52%]' },
  { title: 'w-[80%]', preview: 'w-[70%]' },
  { title: 'w-[50%]', preview: 'w-[62%]' },
  { title: 'w-[70%]', preview: 'w-[75%]' },
  { title: 'w-[58%]', preview: 'w-[60%]' },
  { title: 'w-[72%]', preview: 'w-[52%]' },
]
</script>

<template>
  <div
    role="status"
    aria-label="Beiträge werden geladen"
  >
    <div
      v-for="(row, i) in ROWS"
      :key="i"
      class="flex gap-3.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:px-4"
    >
      <div class="shrink-0 pt-4">
        <USkeleton class="size-10 rounded-full" />
      </div>
      <!-- Zeilenhöhen 23, 21 und 18 px samt Abständen, wie in der echten Zeile -->
      <div
        class="min-w-0 flex-1 py-4"
        :class="{ 'border-b border-accented': i < ROWS.length - 1 }"
      >
        <div class="flex h-[23px] items-center">
          <USkeleton
            class="h-[15px] rounded-sm"
            :class="row.title"
          />
        </div>
        <div class="mt-[3px] flex h-[21px] items-center">
          <USkeleton
            class="h-3 rounded-sm"
            :class="row.preview"
          />
        </div>
        <div class="mt-[7px] flex h-[18px] items-center">
          <USkeleton class="h-[11px] w-[38%] rounded-sm" />
        </div>
      </div>
    </div>
  </div>
</template>
