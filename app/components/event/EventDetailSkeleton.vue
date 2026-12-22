<script setup lang="ts">
/** Platzhalter für alles, was die Eventliste nicht liefert. */
defineProps<{
  /** Das Anmeldeformular gibt es nur bei LADV-Wettkämpfen. */
  showForm: boolean
  /** Gäste sehen keine Kommentare. */
  showComments: boolean
}>()
</script>

<template>
  <div
    role="status"
    aria-label="Event wird geladen"
  >
    <div class="px-4">
      <USkeleton
        v-if="showForm"
        class="mt-7 h-56 w-full"
      />

      <h2 class="mt-7 mb-4 text-base text-highlighted">
        Anmeldungen
      </h2>
      <USkeleton class="mb-4 h-9 w-full" />
      <div
        v-for="i in 3"
        :key="i"
        class="flex items-center gap-3 py-3"
      >
        <USkeleton class="size-8 shrink-0 rounded-full" />
        <div class="space-y-2">
          <USkeleton class="h-3.5 w-32" />
          <USkeleton class="h-3 w-44" />
        </div>
      </div>

      <EventCommentsSkeleton v-if="showComments" />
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
