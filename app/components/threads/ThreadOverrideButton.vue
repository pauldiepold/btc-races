<script setup lang="ts">
import type { ThreadOverrideState } from '~/composables/useThreadOverride'

/** Folgen und Stummschalten als Glocke für die Kopfleiste; die Auswahl liegt im Sheet. */
const props = defineProps<{ threadId: number }>()

const { loaded, state, saving, setState, label, icon } = useThreadOverride(() => props.threadId)
await loaded

const toast = useToast()

const open = ref(false)
const choosing = ref<ThreadOverrideState>(null)
const problem = ref('')

function openSheet() {
  problem.value = ''
  open.value = true
}

async function choose(next: ThreadOverrideState) {
  if (saving.value) return
  problem.value = ''
  if (next !== state.value) {
    choosing.value = next
    const failure = await setState(next)
    if (failure) {
      if (open.value) problem.value = failure
      else toast.add({ title: 'Fehler', description: failure, color: 'error' })
      return
    }
  }
  open.value = false
}
</script>

<template>
  <AppTopBarButton
    :icon="icon"
    :label="label"
    aria-haspopup="dialog"
    @click="openSheet"
  />

  <AppSheet
    v-model:open="open"
    title="Benachrichtigungen"
  >
    <p
      v-if="problem"
      role="alert"
      class="mb-3 text-sm font-medium text-(--status-negative)"
    >
      {{ problem }}
    </p>
    <!-- Zeilen über die volle Breite, der Innenabstand des Sheets gilt hier nicht -->
    <div class="-mx-4 divide-y divide-accented border-t border-accented">
      <AppListRow
        v-for="option in THREAD_OVERRIDE_OPTIONS"
        :key="option.title"
        :icon="option.icon"
        :title="option.title"
        :description="option.description"
        :chevron="false"
        :loading="saving && choosing === option.state"
        :aria-pressed="state === option.state"
        @click="choose(option.state)"
      >
        <template
          v-if="state === option.state"
          #badge
        >
          <UIcon
            name="i-ph-check-bold"
            class="size-4 text-(--accent-text)"
          />
        </template>
      </AppListRow>
    </div>
  </AppSheet>
</template>
