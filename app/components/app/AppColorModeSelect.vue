<script setup lang="ts">
import { storageKey } from '#build/color-mode-options.mjs'

/**
 * Auswahl der Darstellung: „System“, „Hell“ oder „Dunkel“.
 * Der Server kennt die Auswahl nicht, sie liegt im Browser. Bis zum Einhängen ist deshalb kein
 * Feld gewählt, wie im HTML vom Server. Damit trotzdem nichts springt, schreibt ein Skript die
 * Auswahl vor dem ersten Bild an `<html>`, und das CSS unten hebt sie so lange hervor.
 */
const OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Hell' },
  { value: 'dark', label: 'Dunkel' },
]

const colorMode = useColorMode()

// Nicht `colorMode.unknown` allein: Es kann schon vor der Hydration dieser Seite umspringen.
const mounted = ref(import.meta.client && !useNuxtApp().isHydrating)
onMounted(() => {
  mounted.value = true
})
const isKnown = computed(() => mounted.value && !colorMode.unknown)

const selected = computed({
  get: () => isKnown.value ? colorMode.preference : null,
  set: preference => preference && choose(preference),
})

function choose(preference: string) {
  colorMode.preference = preference
  // Auf Seiten mit fester Darstellung (`colorMode` in `definePageMeta`) speichert das Modul nicht.
  try {
    localStorage.setItem(storageKey, preference)
  }
  catch {
    // Speicher gesperrt: Die Auswahl gilt bis zum Neuladen.
  }
}

if (import.meta.server) {
  useHead({
    script: [{
      // Nach dem Skript von `@nuxtjs/color-mode` im Kopf, vor dem Inhalt
      tagPosition: 'bodyOpen',
      innerHTML: 'document.documentElement.dataset.colorPreference=window.__NUXT_COLOR_MODE__?.preference??""',
    }],
  })
}
</script>

<template>
  <AppSegmentedControl
    v-model="selected"
    label="Darstellung"
    :options="OPTIONS"
    class="shrink-0"
    :class="{ 'is-unknown': !isKnown }"
  />
</template>

<style scoped>
:root[data-color-preference='system'] .is-unknown :deep([data-value='system']),
:root[data-color-preference='light'] .is-unknown :deep([data-value='light']),
:root[data-color-preference='dark'] .is-unknown :deep([data-value='dark']) {
  background-color: var(--selected-bg);
  color: var(--ui-text);
  box-shadow: var(--selected-shadow);
}
</style>
