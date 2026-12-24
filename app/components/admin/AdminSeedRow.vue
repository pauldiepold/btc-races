<script setup lang="ts">
/** Datenbank löschen und mit Testdaten füllen. Auf dem Live-Deployment nicht zeigen, der Server lehnt es dort auch ab. */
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
    description="Löscht vorher die ganze Datenbank"
    destructive
    aria-haspopup="dialog"
    @click="open = true"
  />
  <AppConfirm
    v-model:open="open"
    title="Datenbank löschen und neu füllen?"
    description="Alle Events, Anmeldungen und Beiträge auf Preview gehen verloren. Danach stehen dort nur Testdaten."
    confirm-label="Löschen und neu füllen"
    destructive
    :loading="loading"
    :cancel-disabled="loading"
    :problem="problem"
    @confirm="confirm"
  />
</template>
