<script setup lang="ts">
import type { EventDetail } from '~~/shared/types/events'
import { CANCEL_REASON_MAX_LENGTH, cancelReasonAction } from '~~/shared/utils/cancel-reason'

/**
 * Grund eines abgesagten Events ergänzen, ändern oder durch Leeren entfernen. Scheitert das
 * Speichern, bleibt das Sheet mit der Eingabe offen.
 */
const props = defineProps<{
  event: EventDetail
  /** Lädt das Event neu; `false`, wenn das nicht ging. */
  reload: () => Promise<boolean>
  returnFocus: () => HTMLElement | null | undefined
}>()

const open = defineModel<boolean>('open', { default: false })

const toast = useToast()
const id = useId()

// Stand beim Öffnen: Lädt das Event währenddessen neu, bleiben Titel und Eingabe stehen.
const savedReason = ref('')
const reason = ref('')
const saving = ref(false)
const problem = ref('')

watch(open, (isOpen) => {
  if (!isOpen || saving.value) return
  savedReason.value = props.event.cancelReason ?? ''
  reason.value = savedReason.value
  problem.value = ''
}, { immediate: true, flush: 'sync' })

const unchanged = computed(() => reason.value.trim() === savedReason.value)

async function save() {
  // `open`: Tipps während des Schließens zählen nicht mehr.
  if (saving.value || !open.value || unchanged.value) return
  saving.value = true
  problem.value = ''
  try {
    await $fetch(`/api/events/${props.event.id}/cancel-reason`, { method: 'PUT', body: { reason: reason.value } })
    const reloaded = await props.reload()
    open.value = false
    toast.add({
      title: reason.value.trim() ? 'Absage-Grund gespeichert' : 'Absage-Grund entfernt',
      description: reloaded ? undefined : STALE_PAGE_HINT,
      color: 'success',
    })
  }
  catch (err) {
    const message = fetchErrorMessage(err, 'Der Grund wurde nicht gespeichert. Versuche es noch einmal.')
    if (open.value) problem.value = message
    else toast.add({ title: 'Absage-Grund nicht gespeichert', description: message, color: 'error' })
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <AppSheet
    v-model:open="open"
    :title="cancelReasonAction(savedReason)"
    description="Für alle sichtbar. Es wird niemand benachrichtigt."
    :return-focus="returnFocus"
  >
    <form
      :id="`${id}-form`"
      class="mt-2"
      @submit.prevent="save"
    >
      <UTextarea
        v-model="reason"
        aria-label="Grund"
        class="w-full"
        size="xl"
        :rows="3"
        :maxlength="CANCEL_REASON_MAX_LENGTH"
        :readonly="saving"
        autoresize
      />
    </form>
    <template #footer>
      <p
        v-if="problem"
        role="alert"
        class="mb-1 text-sm font-medium text-(--status-negative)"
      >
        {{ problem }}
      </p>
      <UButton
        type="submit"
        :form="`${id}-form`"
        label="Speichern"
        :disabled="saving || unchanged"
        :loading="saving"
        block
        class="h-12 text-base font-bold"
      />
    </template>
  </AppSheet>
</template>
