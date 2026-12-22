<script setup lang="ts">
const headingId = useId()
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="pt-7"
  >
    <h2
      :id="headingId"
      class="px-4 pb-2.5 leading-[1.35]"
    >
      Kommentare
    </h2>
    <div class="flex items-center gap-2.5 px-4 pt-0.5 pb-3">
      <USkeleton class="size-8 shrink-0 rounded-full" />
      <USkeleton class="h-4 w-56" />
    </div>
    <div class="flex min-h-13 items-center border-y border-default px-4">
      <USkeleton class="h-4 w-40" />
    </div>
  </section>
</template>
