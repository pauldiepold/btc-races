<script setup lang="ts">
/** Events, Anmeldungen und Mitglieder löschen und neu anlegen (`runSeed`). Auf dem Live-Deployment nicht zeigen, der Server lehnt es dort auch ab. */
const { open, loading, problem, confirm } = useConfirmedAction({
  failedTitle: 'Testdaten wurden nicht angelegt',
  run: async () => {
    await $fetch('/api/superuser/seed', { method: 'POST' })
    // Auch die Mitglieder sind neu. Bis die App neu lädt, bleibt die Rückfrage samt Ladezustand stehen.
    reloadNuxtApp({ force: true })
    return new Promise<undefined>(() => {})
  },
})
</script>

<template>
  <AppListRow
    icon="i-ph-database"
    title="Testdaten neu anlegen"
    description="Löscht vorher Events, Anmeldungen und Mitglieder"
    destructive
    aria-haspopup="dialog"
    @click="open = true"
  />
  <AppConfirm
    v-model:open="open"
    title="Testdaten neu anlegen?"
    description="Alle Events samt Kommentaren, Anmeldungen und Mitglieder auf Preview werden gelöscht und neu angelegt. Beiträge bleiben, aber ohne Autor."
    confirm-label="Löschen und neu anlegen"
    destructive
    :loading="loading"
    :cancel-disabled="loading"
    :problem="problem"
    @confirm="confirm"
  />
</template>
