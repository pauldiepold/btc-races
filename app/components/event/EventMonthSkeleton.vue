<script setup lang="ts">
/** Platzhalter für einen Monat (`EventMonthSections`) in der Größe echter Zeilen (`EventRowBase`). */
defineProps<{
  /** Für Screenreader, etwa „Events werden geladen“ */
  label: string
  /** Breiten als Klassen, etwa `w-[53%]` */
  rows: readonly {
    name: string
    place: string
    /** Status-Icon */
    status?: boolean
    /** Dritte Zeile mit Etikett */
    badge?: boolean
    /** Dritte Zeile nur mit Angaben, ihre Breite */
    details?: string
  }[]
}>()
</script>

<template>
  <div
    role="status"
    :aria-label="label"
  >
    <div class="flex h-[34px] items-center px-4 pt-3.5">
      <USkeleton class="h-3 w-20 rounded-sm" />
    </div>
    <div
      v-for="(row, i) in rows"
      :key="i"
      class="flex gap-3.5 px-4"
      :class="row.badge ? 'h-[102px]' : row.details ? 'h-[100px]' : 'h-[78px]'"
    >
      <div class="-ml-[3px] flex w-[34px] shrink-0 flex-col items-center gap-2 pt-[19px]">
        <USkeleton class="h-[11px] w-5 rounded-sm" />
        <USkeleton class="h-5 w-7 rounded-sm" />
      </div>
      <USkeleton class="-mx-1.5 my-[19px] w-px shrink-0" />
      <div
        class="relative min-w-0 flex-1 pt-5"
        :class="{ 'border-b border-accented': i < rows.length - 1 }"
      >
        <USkeleton
          class="h-[15px] rounded-sm"
          :class="row.name"
        />
        <USkeleton
          v-if="row.status"
          class="absolute top-[17.5px] right-0 size-5 rounded-full"
        />
        <USkeleton
          class="mt-2.5 h-3 rounded-sm"
          :class="row.place"
        />
        <USkeleton
          v-if="row.badge"
          class="mt-2 h-5 w-24 rounded-sm"
        />
        <USkeleton
          v-else-if="row.details"
          class="mt-2.5 h-3 rounded-sm"
          :class="row.details"
        />
      </div>
    </div>
  </div>
</template>
