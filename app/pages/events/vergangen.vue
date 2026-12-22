<script setup lang="ts">
definePageMeta({ layout: 'subpage', public: true })

defineOgImage('Default', { title: 'Vergangene Events - Berlin Track Club' }, [
  { key: 'og', width: 1200, height: 630 },
  { key: 'whatsapp', width: 600, height: 600 },
])

useHead({ title: 'Vergangene Events | Berlin Track Club' })
</script>

<template>
  <EventListPage time-range="past" />
</template>
