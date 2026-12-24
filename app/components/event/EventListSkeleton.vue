<script setup lang="ts">
/** Platzhalter der Event-Liste, mit und ohne dritte Zeile und Status-Icon. */
const ROWS = [
  { name: 'w-[53%]', place: 'w-[38%]', badge: true, status: true },
  { name: 'w-[62%]', place: 'w-[47%]' },
  { name: 'w-[49%]', place: 'w-[34%]', badge: true },
  { name: 'w-[58%]', place: 'w-[43%]', status: true },
  { name: 'w-[53%]', place: 'w-[38%]', badge: true, status: true },
  { name: 'w-[77%]', place: 'w-[62%]', badge: true },
  { name: 'w-[49%]', place: 'w-[34%]', status: true },
  { name: 'w-[62%]', place: 'w-[47%]', badge: true },
]
</script>

<template>
  <EventMonthSkeleton
    label="Events werden geladen"
    :rows="ROWS"
  />
</template>
