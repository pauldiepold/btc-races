<script setup lang="ts">
/** Platzhalter in der Größe von `ThreadPost`, mit einzeiligem Titel. */
</script>

<template>
  <div class="px-4 pt-1">
    <!-- Zeilenhöhen 20, 31 (Desktop 36), 20, 20 und 24 px samt Abständen, wie im echten Beitrag -->
    <div class="flex h-5 items-center">
      <USkeleton class="h-3.5 w-13 rounded-sm" />
    </div>
    <div class="mt-1 flex h-[31px] items-center lg:h-9">
      <USkeleton class="h-6.5 w-[88%] rounded-sm" />
    </div>
    <div class="mt-3.5 flex items-center gap-2.5">
      <USkeleton class="size-9 shrink-0 rounded-full" />
      <div>
        <div class="flex h-5 items-center">
          <USkeleton class="h-3.5 w-22 rounded-sm" />
        </div>
        <div class="flex h-5 items-center">
          <USkeleton class="h-3 w-32 rounded-sm" />
        </div>
      </div>
    </div>
    <div class="mt-4">
      <div
        v-for="width in ['w-full', 'w-[94%]', 'w-[60%]']"
        :key="width"
        class="flex h-6 items-center"
      >
        <USkeleton
          class="h-3.5 rounded-sm"
          :class="width"
        />
      </div>
    </div>
  </div>
</template>
