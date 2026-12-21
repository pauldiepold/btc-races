<script setup lang="ts">
definePageMeta({ title: 'LADV importieren' })

const toast = useToast()
const loading = ref(false)
const url = ref('')
const eventType = ref<'ladv' | 'ladv_external'>()

const eventTypeItems = [
  {
    value: 'ladv',
    label: 'Meldung über LADV',
    description: 'Die Anmeldung läuft über LADV — Coaches pflegen den Meldestand.',
  },
  {
    value: 'ladv_external',
    label: 'Externe Meldung',
    description: 'Die Anmeldung läuft direkt über den Veranstalter (E-Mail, eigenes Formular). Hier nur internes Tracking.',
  },
]

async function onSubmit() {
  if (!url.value.trim() || !eventType.value) return
  loading.value = true
  try {
    const { id } = await $fetch<{ id: string }>('/api/events/ladv-import', {
      method: 'POST',
      body: { url: url.value.trim(), eventType: eventType.value },
    })
    await navigateTo(`/${id}`)
  }
  catch (e: unknown) {
    const err = e as { status?: number, data?: { statusMessage?: string, message?: string, data?: { existingEventId?: string } } }
    if (err.status === 409 && err.data?.data?.existingEventId) {
      toast.add({ title: 'Event bereits vorhanden', description: 'Du wirst zur bestehenden Veranstaltung weitergeleitet.', color: 'warning' })
      await navigateTo(`/${err.data.data.existingEventId}`)
    }
    else if (err.status === 502) {
      toast.add({ title: 'LADV nicht erreichbar', description: err.data?.statusMessage ?? 'Bitte später erneut versuchen.', color: 'error' })
    }
    else {
      toast.add({ title: 'Fehler', description: err.data?.message ?? 'Ein Fehler ist aufgetreten.', color: 'error' })
    }
  }
  finally {
    loading.value = false
  }
}
const back = useBackLink({ to: '/', label: 'Alle Events' })
</script>

<template>
  <UContainer class="py-10 max-w-xl">
    <div class="mb-8">
      <UButton
        :to="back.to.value"
        icon="i-ph-arrow-left"
        :label="back.label.value"
        color="neutral"
        variant="ghost"
        size="sm"
        class="mb-4"
        @click="back.goBack"
      />
      <h1 class="text-2xl font-bold tracking-tight text-highlighted">
        LADV importieren
      </h1>
      <p class="mt-2 text-sm text-muted">
        Füge eine LADV-Veranstaltungs-URL ein, um das Event automatisch anzulegen.
      </p>
    </div>

    <form
      class="space-y-5"
      @submit.prevent="onSubmit"
    >
      <UFormField
        label="LADV-URL"
        required
      >
        <UInput
          v-model="url"
          type="url"
          placeholder="https://ladv.de/ausschreibung/..."
          class="w-full"
          :disabled="loading"
        />
      </UFormField>

      <UFormField
        label="Wie wird gemeldet?"
        required
      >
        <URadioGroup
          v-model="eventType"
          :items="eventTypeItems"
          value-key="value"
          :disabled="loading"
        />
      </UFormField>

      <div class="flex justify-end gap-3">
        <UButton
          to="/"
          color="neutral"
          variant="ghost"
          label="Abbrechen"
        />
        <UButton
          type="submit"
          icon="i-ph-download-simple"
          label="Importieren"
          :loading="loading"
          :disabled="!url.trim() || !eventType"
        />
      </div>
    </form>
  </UContainer>
</template>
