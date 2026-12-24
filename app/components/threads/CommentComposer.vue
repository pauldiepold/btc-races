<script setup lang="ts">
// Ein mitwachsendes Feld; der Senden-Button darin erscheint erst mit Text.
// Enter macht einen Umbruch, gesendet wird per Button oder Cmd/Ctrl+Enter.
// Der Entwurf lebt hier, damit Tastendrücke den Elternteil nicht neu rendern.
// `submit` liefert `true`, wenn gepostet wurde (dann wird der Entwurf geleert).
// Abstände und Kleben setzt der Aufrufer.
const props = defineProps<{
  submit: (body: string) => Promise<boolean>
  disabled?: boolean
}>()

const draft = ref('')
const sending = ref(false)
const hasText = computed(() => draft.value.trim().length > 0)
useUnsentText(() => hasText.value)

const canSend = computed(() => hasText.value && !sending.value && !props.disabled)

async function onSend() {
  if (!canSend.value) return
  sending.value = true
  try {
    if (await props.submit(draft.value.trim())) {
      draft.value = ''
    }
  }
  finally {
    sending.value = false
  }
}

// Per Tastatur ausgelöst (`detail` 0) geht der Fokus zurück ins Feld, denn der Button
// verschwindet. Nach einem Tipp nicht: Das öffnete die Bildschirmtastatur wieder.
const field = useTemplateRef('field')
function onButton(e: MouseEvent) {
  if (e.detail === 0) field.value?.textareaRef?.focus()
  onSend()
}
</script>

<template>
  <div class="relative rounded-md bg-accented has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:-outline-offset-2 has-[textarea:focus-visible]:outline-primary">
    <!-- Rechts bleibt immer Platz für den Button: So bricht der Text nicht um, wenn er erscheint. -->
    <UTextarea
      ref="field"
      v-model="draft"
      :rows="1"
      autoresize
      :maxrows="8"
      variant="none"
      placeholder="Kommentar schreiben …"
      aria-label="Kommentar"
      class="flex w-full"
      :ui="{ base: 'min-h-11 resize-none py-2.75 pr-12 pl-3.5 text-base/5.5 md:text-base/5.5 placeholder:text-(--surface-text-muted)' }"
      @keydown.enter.meta.prevent="onSend"
      @keydown.enter.ctrl.prevent="onSend"
    />
    <UButton
      v-if="hasText"
      icon="i-ph-paper-plane-right-fill"
      color="primary"
      aria-label="Kommentar senden"
      class="absolute right-1 bottom-1 size-9 justify-center p-0 after:absolute after:-inset-1"
      :loading="sending"
      :disabled="!canSend"
      @click="onButton"
    />
  </div>
</template>
