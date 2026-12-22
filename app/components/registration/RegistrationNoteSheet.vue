<script setup lang="ts">
import type { RegistrationDetail } from '~~/shared/types/events'

/**
 * Eigene Notiz bei Typen mit direkter Antwort; mit Wunschstand steht sie im Anmelde-Sheet.
 * Scheitert das Speichern, bleibt das Sheet mit der Eingabe offen.
 */
const props = defineProps<{
  registration: RegistrationDetail | null
  /** Lädt das Event neu; `false`, wenn das nicht ging. */
  reload: () => Promise<boolean>
}>()

const open = defineModel<boolean>('open', { default: false })

const toast = useToast()

const storedNote = () => props.registration?.notes?.trim() ?? ''

// Der Titel steht beim Öffnen fest: Das Neuladen nach dem Speichern soll ihn nicht umschalten.
const hadNote = ref(false)
const note = ref('')
const problem = ref('')
const saving = ref(false)

// Läuft das Speichern noch, zeigt das erneut geöffnete Sheet weiter dessen Eingabe.
watch(open, (isOpen) => {
  if (!isOpen || saving.value) return
  hadNote.value = !!storedNote()
  note.value = storedNote()
  problem.value = ''
})

async function save() {
  // `open`: Tipps während des Schließens zählen nicht mehr.
  if (saving.value || !open.value || !props.registration) return
  const wanted = note.value.trim()
  if (wanted === storedNote()) {
    open.value = false
    return
  }

  saving.value = true
  problem.value = ''
  try {
    let error: unknown = null
    try {
      await $fetch(`/api/registrations/${props.registration.id}`, { method: 'PATCH', body: { notes: wanted || null } })
    }
    catch (err) {
      error = err
    }
    const reloaded = await props.reload()
    // Die Seite reicht das neue Event erst im nächsten Tick durch.
    await nextTick()

    // Steht die Notiz trotz Fehler da, ging nur die Antwort verloren.
    if (error && storedNote() !== wanted) {
      return fail(registrationErrorMessage(error, 'Deine Notiz wurde nicht gespeichert. Versuche es noch einmal.'))
    }
    open.value = false
    toast.add({
      title: wanted ? 'Notiz gespeichert' : 'Notiz gelöscht',
      description: reloaded ? undefined : STALE_PAGE_HINT,
      color: 'success',
    })
  }
  finally {
    saving.value = false
  }
}

function fail(message: string) {
  if (open.value) problem.value = message
  else toast.add({ title: message, color: 'error' })
}
</script>

<template>
  <AppSheet
    v-model:open="open"
    :title="hadNote ? 'Notiz ändern' : 'Notiz hinzufügen'"
  >
    <label class="block">
      <span class="mb-1.5 block font-semibold">
        Notiz <span class="text-sm font-normal text-muted">öffentlich</span>
      </span>
      <UTextarea
        v-model="note"
        :disabled="saving"
        placeholder="z. B. Komme etwas später"
        class="w-full"
        :ui="{ base: 'min-h-12 py-3' }"
        size="xl"
        :rows="2"
        :maxrows="4"
        autoresize
      />
    </label>

    <!-- Nur Meldung und Button: Der Fußbereich bleibt auch über der Tastatur vollständig. -->
    <template #footer>
      <p
        v-if="problem"
        role="alert"
        class="mb-1 text-sm font-medium text-(--status-negative)"
      >
        {{ problem }}
      </p>
      <UButton
        label="Speichern"
        :disabled="saving"
        :loading="saving"
        block
        class="h-12 text-base font-bold text-on-primary"
        @click="save"
      />
    </template>
  </AppSheet>
</template>
