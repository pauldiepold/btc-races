<script setup lang="ts">
/** Platzhalter für den Anfang eines Chats. */
</script>

<template>
  <div class="space-y-3.5 p-4">
    <div
      v-for="width in ['w-[58%]', 'w-[70%]', 'w-[44%]']"
      :key="width"
      class="flex items-end gap-2"
    >
      <USkeleton class="size-7 shrink-0 rounded-full" />
      <USkeleton
        class="h-10 rounded-sm"
        :class="width"
      />
    </div>
  </div>
</template>
