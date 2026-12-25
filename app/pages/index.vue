<script setup lang="ts">
import { isLoginPage } from '~~/shared/utils/login-redirect'

definePageMeta({ layout: 'subpage' })

defineOgImage('Default', { title: 'Events - Berlin Track Club' }, [
  { key: 'og', width: 1200, height: 630 },
  { key: 'whatsapp', width: 600, height: 600 },
])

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
