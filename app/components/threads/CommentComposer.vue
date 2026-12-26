<script setup lang="ts">
import type { CommentQuote } from '~~/shared/utils/threads/comment-quote'

// Ein mitwachsendes Feld; der Senden-Button darin erscheint erst mit Text.
// Enter macht einen Umbruch, gesendet wird per Button oder Cmd/Ctrl+Enter.
// Der Entwurf lebt hier, damit Tastendrücke den Elternteil nicht neu rendern.
// `submit` liefert `true`, wenn gepostet wurde (dann wird der Entwurf geleert).
// Abstände und Kleben setzt der Aufrufer.
const props = defineProps<{
  submit: (body: string) => Promise<boolean>
  disabled?: boolean
  /** Kommentar, auf den geantwortet wird; steht über dem Feld. */
  replyTo?: CommentQuote | null
}>()

const emit = defineEmits<{
  /** Bezug verwerfen; der getippte Text bleibt stehen. */
  'cancel-reply': []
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

function onCancelReply(e: MouseEvent) {
  if (e.detail === 0) field.value?.textareaRef?.focus()
  emit('cancel-reply')
}

const replyId = useId()

defineExpose({
  /** Fokus ins Feld, auch aus einem offenen Sheet heraus. Direkt im Tipp aufrufen, sonst öffnet iOS die Tastatur nicht. */
  focus() {
    const el = field.value?.textareaRef
    if (el) focusPastTrap(el)
  },
})
</script>

<template>
  <div
    v-if="replyTo"
    class="flex items-center gap-2.5 pt-0.5 pb-2 pl-0.5 text-sm/4.75"
  >
    <UIcon
      name="i-ph-arrow-bend-up-left"
      class="size-4.5 shrink-0 text-(--accent-text)"
    />
    <p
      :id="replyId"
      class="min-w-0 flex-1 truncate text-muted"
    >
      <span class="sr-only">Antwort auf: </span>
      <span
        v-if="replyTo.author"
        class="font-bold text-default"
      >{{ replyTo.author }}{{ ' ' }}</span>
      <span :class="replyTo.deleted ? 'italic' : ''">{{ replyTo.text }}</span>
    </p>
    <!-- `mousedown.prevent`: Der Fokus bleibt im Feld, die Tastatur offen. -->
    <button
      type="button"
      aria-label="Antwort verwerfen"
      class="relative flex shrink-0 rounded-sm text-muted transition-colors after:absolute after:-inset-x-3 after:-inset-y-3.25 hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      @mousedown.prevent
      @click="onCancelReply"
    >
      <UIcon
        name="i-ph-x"
        class="size-4.5"
      />
    </button>
  </div>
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
      :aria-describedby="replyTo ? replyId : undefined"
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
