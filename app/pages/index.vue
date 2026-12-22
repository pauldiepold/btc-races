<script setup lang="ts">
definePageMeta({ layout: 'subpage' })

defineOgImage('Default', { title: 'Events - Berlin Track Club' }, [
  { key: 'og', width: 1200, height: 630 },
  { key: 'whatsapp', width: 600, height: 600 },
])

useHead({ title: 'Events | Berlin Track Club' })
</script>

<template>
  <EventListPage time-range="upcoming" />
</template>
