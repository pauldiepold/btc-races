<script setup lang="ts">
/** Platzhalter für alles, was die Eventliste nicht liefert. */
defineProps<{
  /** Gäste sehen keine Kommentare. */
  showComments: boolean
}>()
</script>

<template>
  <div
    role="status"
    aria-label="Event wird geladen"
  >
    <div class="mt-5 flex min-h-[74px] items-center justify-between gap-3 border-y border-accented px-4 py-3">
      <div class="space-y-2">
        <USkeleton class="h-5 w-32" />
        <USkeleton class="h-3.5 w-40" />
      </div>
      <USkeleton class="h-10 w-27 shrink-0 rounded-full" />
    </div>

    <EventCommentsSkeleton v-if="showComments" />

    <div class="pt-[30px]">
      <h2 class="px-4 pb-2 text-[22px] leading-[1.35] font-bold tracking-[-0.02em]">
        Details
      </h2>
      <div
        v-for="i in 3"
        :key="i"
        class="flex h-[34px] items-center gap-3 px-4"
      >
        <USkeleton class="h-3.5 w-26 shrink-0" />
        <USkeleton class="h-3.5 w-40" />
      </div>
    </div>
  </div>
</template>
