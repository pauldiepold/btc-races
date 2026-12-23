<script setup lang="ts">
const headingId = useId()
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="pt-[22px]"
  >
    <div class="flex min-h-11 items-center px-4">
      <h2
        :id="headingId"
        class="text-[22px] leading-[1.35] font-bold tracking-[-0.02em]"
      >
        Kommentare
      </h2>
    </div>
    <div class="flex items-center gap-2.5 px-4 pt-1.5">
      <USkeleton class="size-8 shrink-0 rounded-full" />
      <USkeleton class="h-4 w-56" />
    </div>
  </section>
</template>
