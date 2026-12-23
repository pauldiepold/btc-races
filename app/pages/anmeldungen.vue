<script setup lang="ts">
definePageMeta({ title: 'Meine Anmeldungen', layout: 'subpage' })

useHead({ title: 'Meine Anmeldungen | Berlin Track Club' })

const { loaded, registrations, today, status, refresh } = useMyRegistrations('upcoming')

await loaded
</script>

<template>
  <div class="[--event-list-top:var(--app-top-bar-height)] lg:[--event-list-top:var(--ui-header-height)]">
    <!-- Über den Monaten (`--event-list-top`) kleben mobil die Kopfleiste, am Desktop die Kopfnavigation. -->
    <AppTopBar title="Meine Anmeldungen" />

    <div class="mx-auto w-full max-w-(--app-column-width) lg:pb-14">
      <RegistrationMyRegistrationList
        :registrations="registrations ?? null"
        :today="today"
        :failed="status === 'error'"
        @retry="refresh()"
      />
    </div>
  </div>
</template>
