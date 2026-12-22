<script setup lang="ts">
import type { ThreadOverrideState } from '~/composables/useThreadOverride'

/** Folgen und Stummschalten als Glocke für die Kopfleiste; die Auswahl liegt im Sheet. */
const props = defineProps<{ threadId: number }>()

const { loaded, state, saving, setState, label, icon } = useThreadOverride(() => props.threadId)
await loaded

const open = ref(false)

const OPTIONS: { state: ThreadOverrideState, title: string, description: string, icon: string }[] = [
  { state: null, title: 'Automatisch', description: 'Neue Kommentare melden, wenn du beteiligt bist', icon: 'i-ph-bell' },
  { state: 'following', title: 'Folgen', description: 'Jeden neuen Kommentar melden', icon: 'i-ph-bell-ringing' },
  { state: 'muted', title: 'Stummschalten', description: 'Neue Kommentare nicht melden', icon: 'i-ph-bell-slash' },
]

const choosing = ref<ThreadOverrideState>(null)

async function choose(next: ThreadOverrideState) {
  if (saving.value) return
  if (next !== state.value) {
    choosing.value = next
    await setState(next)
  }
  open.value = false
}
</script>

<template>
  <AppTopBarButton
    :icon="icon"
    :label="label"
    aria-haspopup="dialog"
    @click="open = true"
  />

  <AppSheet
    v-model:open="open"
    title="Benachrichtigungen"
  >
    <!-- Zeilen über die volle Breite, der Innenabstand des Sheets gilt hier nicht -->
    <div class="-mx-4 divide-y divide-default border-t border-default">
      <AppListRow
        v-for="option in OPTIONS"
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
            class="size-4 text-primary"
          />
        </template>
      </AppListRow>
    </div>
  </AppSheet>
</template>
