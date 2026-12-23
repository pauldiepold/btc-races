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
const name = useId()

// Nicht `colorMode.unknown` allein: Es kann schon vor der Hydration dieser Seite umspringen.
const mounted = ref(import.meta.client && !useNuxtApp().isHydrating)
onMounted(() => {
  mounted.value = true
})
const isKnown = computed(() => mounted.value && !colorMode.unknown)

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
  <div
    role="radiogroup"
    aria-label="Darstellung"
    class="flex shrink-0 rounded-md bg-accented p-0.75 dark:bg-muted"
    :class="{ 'is-unknown': !isKnown }"
  >
    <label
      v-for="option in OPTIONS"
      :key="option.value"
      :data-value="option.value"
      class="option relative flex h-9.5 grow cursor-pointer items-center justify-center rounded-sm px-2.25 text-sm font-semibold text-muted transition-colors hover:text-default has-focus-visible:outline-2 has-focus-visible:outline-primary"
    >
      <!-- `autocomplete`: Firefox stellt sonst beim Neuladen eine alte Auswahl her. -->
      <input
        type="radio"
        class="sr-only"
        autocomplete="off"
        :name="name"
        :value="option.value"
        :checked="isKnown && colorMode.preference === option.value"
        @change="choose(option.value)"
      >
      {{ option.label }}
    </label>
  </div>
</template>

<style scoped>
.option:has(:checked),
:root[data-color-preference='system'] .is-unknown .option[data-value='system'],
:root[data-color-preference='light'] .is-unknown .option[data-value='light'],
:root[data-color-preference='dark'] .is-unknown .option[data-value='dark'] {
  background-color: var(--ui-bg);
  color: var(--ui-text);
  box-shadow: var(--selected-shadow);
}

.dark .option:has(:checked),
.dark[data-color-preference='system'] .is-unknown .option[data-value='system'],
.dark[data-color-preference='light'] .is-unknown .option[data-value='light'],
.dark[data-color-preference='dark'] .is-unknown .option[data-value='dark'] {
  background-color: var(--ui-border-accented);
}
</style>
