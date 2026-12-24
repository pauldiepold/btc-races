<script setup lang="ts">
definePageMeta({ title: 'Vergangene Anmeldungen', layout: 'subpage' })

useHead({ title: 'Vergangene Anmeldungen | Berlin Track Club' })
</script>

<template>
  <RegistrationMyRegistrationListPage time-range="past" />
</template>
