<script setup lang="ts">
definePageMeta({ layout: 'subpage', public: true })

useHead({ title: 'Vergangene Events | Berlin Track Club' })
</script>

<template>
  <EventListPage time-range="past" />
</template>
