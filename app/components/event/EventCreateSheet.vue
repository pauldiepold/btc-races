<script setup lang="ts">
/** „+“ in der Kopfleiste mit der Auswahl, welche Art von Event man anlegt. */
const open = ref(false)

const options = [
  { title: 'Training', description: 'Trainingstermin erstellen', icon: eventTypeIcons['training']!, to: '/events/neu?type=training' },
  { title: 'Wettkampf aus LADV', description: 'Ausschreibung aus der LADV-Datenbank importieren', icon: 'i-ph-download-simple', to: '/events/ladv-importieren' },
  { title: 'Wettkampf', description: 'Wettkampf manuell anlegen', icon: eventTypeIcons['competition']!, to: '/events/neu?type=competition' },
  { title: 'Social', description: 'Gemeinschaftsevent anlegen', icon: eventTypeIcons['social']!, to: '/events/neu?type=social' },
]
</script>

<template>
  <AppTopBarButton
    icon="i-ph-plus"
    label="Event erstellen"
    aria-haspopup="dialog"
    primary
    @click="open = true"
  />

  <AppSheet
    v-model:open="open"
    title="Event erstellen"
  >
    <!-- Zeilen über die volle Breite, der Innenabstand des Sheets gilt hier nicht -->
    <div class="-mx-4 divide-y divide-accented border-t border-accented">
      <AppListRow
        v-for="option in options"
        :key="option.to"
        class="min-h-16"
        :icon="option.icon"
        :title="option.title"
        :description="option.description"
        :to="option.to"
        @click="open = false"
      />
    </div>
  </AppSheet>
</template>
