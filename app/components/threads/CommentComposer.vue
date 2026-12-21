<script setup lang="ts">
// Eingabe mit Schreiben/Vorschau-Tabs. Der Entwurf lebt hier, damit Tastendrücke
// den Elternteil nicht neu rendern. `submit` liefert `true`, wenn gepostet wurde
// (dann wird der Entwurf geleert). Position/Sticky/Schatten setzt der Aufrufer
// per `class`.
const props = defineProps<{
  submit: (body: string) => Promise<boolean>
  disabled?: boolean
}>()

const draft = ref('')
const inputMode = ref<'write' | 'preview'>('write')
const sending = ref(false)

const inputTabs = [
  { value: 'write', label: 'Schreiben' },
  { value: 'preview', label: 'Vorschau' },
]

const canSend = computed(() => draft.value.trim().length > 0 && !sending.value && !props.disabled)

async function onSend() {
  if (!canSend.value) return
  sending.value = true
  try {
    if (await props.submit(draft.value.trim())) {
      draft.value = ''
      inputMode.value = 'write'
    }
  }
  finally {
    sending.value = false
  }
}
</script>

<template>
  <div class="rounded-[--ui-radius] border border-default bg-elevated">
    <div class="flex items-center justify-between gap-2 border-b border-default px-3 py-1.5">
      <UTabs
        v-model="inputMode"
        :items="inputTabs"
        :content="false"
        size="xs"
        color="primary"
      />
      <span class="text-xs text-dimmed pr-1">
        Markdown
      </span>
    </div>

    <div class="p-3">
      <UTextarea
        v-show="inputMode === 'write'"
        v-model="draft"
        :rows="3"
        autoresize
        :maxrows="10"
        placeholder="Schreib einen Kommentar …"
        class="w-full"
        @keydown.enter.meta.prevent="onSend"
        @keydown.enter.ctrl.prevent="onSend"
      />
      <div
        v-show="inputMode === 'preview'"
        class="text-sm min-h-[5rem] rounded-[--ui-radius] bg-default/50 px-3 py-2"
      >
        <p
          v-if="!draft.trim()"
          class="text-muted"
        >
          Nichts zum Vorschauen.
        </p>
        <ThreadsMarkdownBody
          v-else
          :source="draft"
        />
      </div>

      <div class="flex justify-end mt-2">
        <UButton
          label="Senden"
          icon="i-ph-paper-plane-right"
          color="primary"
          :loading="sending"
          :disabled="!canSend"
          @click="onSend"
        />
      </div>
    </div>
  </div>
</template>
