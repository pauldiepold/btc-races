<script setup lang="ts">
import { isLoginPage } from '~~/shared/utils/auth/login-redirect'

definePageMeta({ layout: 'subpage' })

const route = useRoute()
useHead({
  title: 'Events | Berlin Track Club',
  // Jede Seite nur für Mitglieder führt Gäste mit eigenem Ziel hierher. Suchmaschinen brauchen die Startseite einmal.
  meta: () => isLoginPage(route.fullPath) ? [{ name: 'robots', content: 'noindex' }] : [],
})
</script>

<template>
  <EventListPage time-range="upcoming" />
</template>
