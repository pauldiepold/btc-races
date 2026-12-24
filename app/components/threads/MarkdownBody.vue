<script setup lang="ts">
/** Abstand zwischen Absätzen und Listen: `--md-gap`, sonst so knapp wie in einer Chatblase. */
const props = defineProps<{ source: string }>()

// Per computed gerendert: nur bei geänderter Quelle, nicht bei jedem Re-Render
// des Elternteils (z. B. Tastendrücke im Entwurf).
const html = computed(() => renderMarkdown(props.source))
</script>

<template>
  <!-- eslint-disable vue/no-v-html -- sanitisierter renderMarkdown-Output -->
  <div
    class="md-body"
    v-html="html"
  />
</template>

<style scoped>
/* Eingefügte Adressen sind oft breiter als die Blase. */
.md-body {
  overflow-wrap: anywhere;
}
.md-body :deep(p) {
  margin: var(--md-gap, 0.25rem) 0;
}
.md-body :deep(p:first-child) {
  margin-top: 0;
}
.md-body :deep(p:last-child) {
  margin-bottom: 0;
}
.md-body :deep(ul),
.md-body :deep(ol) {
  margin: var(--md-gap, 0.25rem) 0;
  padding-left: 1.25rem;
  list-style: revert;
}
.md-body :deep(a) {
  color: var(--accent-text);
  text-decoration: underline;
}
.md-body :deep(code) {
  font-size: 0.85em;
  padding: 0.1rem 0.3rem;
  border-radius: var(--ui-radius);
  /* Aus der Schriftfarbe: Die Fläche darunter ist je nach Kommentar grau oder gelb. */
  background: color-mix(in srgb, currentColor 10%, transparent);
}
.md-body :deep(pre) {
  margin: 0.4rem 0;
  padding: 0.6rem 0.8rem;
  border-radius: var(--ui-radius);
  background: color-mix(in srgb, currentColor 10%, transparent);
  overflow-x: auto;
}
.md-body :deep(pre code) {
  padding: 0;
  background: transparent;
}
</style>
