<script setup lang="ts">
import type { EventType } from '~~/shared/utils/registration'

/** Auswahl, welche Art von Event man anlegt. */
const open = defineModel<boolean>('open', { default: false })

const options: { type: EventType, label: string, description: string, icon: string }[] = [
  { type: 'ladv', label: 'LADV-Import', description: 'Wettkampf aus der LADV-Datenbank importieren', icon: 'i-ph-download-simple' },
  { type: 'competition', label: 'Wettkampf', description: 'Wettkampf manuell anlegen', icon: eventTypeIcons['competition']! },
  { type: 'training', label: 'Training', description: 'Trainingstermin erstellen', icon: eventTypeIcons['training']! },
  { type: 'social', label: 'Social', description: 'Gemeinschaftsevent anlegen', icon: eventTypeIcons['social']! },
]

async function create(type: EventType) {
  open.value = false
  await navigateTo(type === 'ladv' ? '/events/ladv-importieren' : `/events/neu?type=${type}`)
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Event erstellen"
    description="Wähle, welche Art von Event du anlegen möchtest."
  >
    <slot />
    <template #body>
      <div class="divide-y divide-default border-y border-default">
        <AppListRow
          v-for="option in options"
          :key="option.type"
          :icon="option.icon"
          :title="option.label"
          :description="option.description"
          @click="create(option.type)"
        />
      </div>
    </template>
  </UModal>
</template>
