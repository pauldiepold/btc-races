<template>
  <section class="mt-12">
    <h2 class="mb-4 font-display text-lg font-semibold text-highlighted">
      Kommentare
    </h2>
    <div
      v-for="i in 2"
      :key="i"
      class="mt-6 flex gap-3"
    >
      <USkeleton class="size-8 shrink-0 rounded-full" />
      <USkeleton class="h-16 flex-1" />
    </div>
    <USkeleton class="mt-6 h-12 w-full" />
  </section>
</template>
