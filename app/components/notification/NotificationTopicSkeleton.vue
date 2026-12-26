<script setup lang="ts">
/** Platzhalter für die Themen in der Größe der echten Gruppen und Zeilen. */
const GROUPS = [
  { title: 'w-32', rows: ['w-28', 'w-35', 'w-30', 'w-25', 'w-22'] },
  { title: 'w-45', rows: ['w-58', 'w-26', 'w-32', 'w-56'] },
]
</script>

<template>
  <div
    role="status"
    aria-label="Einstellungen werden geladen"
  >
    <div
      v-for="group in GROUPS"
      :key="group.title"
      class="mt-6"
    >
      <div class="flex h-5.5 items-center px-4 pb-0.5">
        <USkeleton
          class="h-3 rounded-sm"
          :class="group.title"
        />
      </div>
      <div class="mx-4 divide-y divide-accented">
        <div
          v-for="row in group.rows"
          :key="row"
          class="flex h-13 items-center justify-between"
        >
          <USkeleton
            class="h-3.5 rounded-sm"
            :class="row"
          />
          <USkeleton class="h-3 w-20 rounded-sm" />
        </div>
      </div>
    </div>
  </div>
</template>
