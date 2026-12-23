<script setup lang="ts">
// Kompakte Eingabe: einzeiliges, mitwachsendes Feld + quadratischer Senden-Button.
// Enter macht einen Umbruch, gesendet wird per Button oder Cmd/Ctrl+Enter.
// Der Entwurf lebt hier, damit Tastendrücke den Elternteil nicht neu rendern.
// `submit` liefert `true`, wenn gepostet wurde (dann wird der Entwurf geleert).
// Position/Sticky/Schatten setzt der Aufrufer per `class`.
const props = defineProps<{
  submit: (body: string) => Promise<boolean>
  disabled?: boolean
}>()

const draft = ref('')
const sending = ref(false)
useUnsentText(() => draft.value.trim().length > 0)

const canSend = computed(() => draft.value.trim().length > 0 && !sending.value && !props.disabled)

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
</script>

<template>
  <div class="flex items-end gap-2 rounded-md border border-default bg-elevated p-2 has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:-outline-offset-1 has-[textarea:focus-visible]:outline-primary">
    <UTextarea
      v-model="draft"
      :rows="1"
      autoresize
      :maxrows="8"
      variant="none"
      placeholder="Schreib einen Kommentar …"
      aria-label="Kommentar"
      class="min-w-0 flex-1"
      :ui="{ base: 'min-h-11 py-2.5' }"
      @keydown.enter.meta.prevent="onSend"
      @keydown.enter.ctrl.prevent="onSend"
    />
    <UButton
      icon="i-ph-paper-plane-right"
      color="primary"
      aria-label="Kommentar senden"
      class="size-11 shrink-0 justify-center"
      :loading="sending"
      :disabled="!canSend"
      @click="onSend"
    />
  </div>
</template>
