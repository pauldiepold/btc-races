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
    <div class="mt-[18px] flex min-h-17 items-center gap-3 border-y border-default px-4 py-3">
      <USkeleton class="h-9 w-24 shrink-0 rounded-full" />
      <div class="space-y-2">
        <USkeleton class="h-4 w-32" />
        <USkeleton class="h-3 w-44" />
      </div>
    </div>

    <div
      v-if="showComments"
      class="px-4"
    >
      <EventCommentsSkeleton />
    </div>

    <div class="pt-7">
      <h2 class="px-4 pb-2.5 leading-[1.35]">
        Details
      </h2>
      <div class="divide-y divide-default border-y border-default">
        <div
          v-for="i in 3"
          :key="i"
          class="space-y-2 px-4 py-4"
        >
          <USkeleton class="h-3 w-24" />
          <USkeleton class="h-4 w-48" />
        </div>
      </div>
    </div>
  </div>
</template>
