<script setup lang="ts">
/** Platzhalter für den Anfang eines Chats. */
</script>

<template>
  <div class="space-y-4.5 px-3 py-4">
    <div
      v-for="width in ['w-[58%]', 'w-[70%]', 'w-[44%]']"
      :key="width"
      class="flex gap-2.5"
    >
      <USkeleton class="mt-px size-8.5 shrink-0 rounded-full" />
      <div class="flex-1">
        <USkeleton class="mt-1 mb-2 h-3 w-28 rounded-sm" />
        <USkeleton
          class="h-9.75 max-w-75 rounded-md"
          :class="width"
        />
      </div>
    </div>
  </div>
</template>
