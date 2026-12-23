<script setup lang="ts">
/**
 * Hält ihren Inhalt mobil schwebend am unteren Bildschirmrand, über dem sicheren Rand.
 * Der Inhalt bringt die Fläche mit (`floating-surface pointer-events-auto`), daneben
 * gehen Tipps durch. Ebene (`z-*`) und Verhalten ab `lg` bestimmt der Aufrufer.
 */
defineProps<{
  /** Nach unten aus dem Bild gefahren. Bleibt mit der Tastatur erreichbar. */
  away?: boolean
  /** Eine Etage höher: über der Hauptnavigation. */
  raised?: boolean
}>()
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 bottom-[calc(var(--mobile-nav-gap)+env(safe-area-inset-bottom))] flex justify-center transition-transform duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
    :class="away
      ? 'max-lg:translate-y-[calc(100%+2*var(--mobile-nav-gap)+env(safe-area-inset-bottom))]'
      : raised
        ? 'max-lg:-translate-y-[calc(var(--mobile-nav-height)+var(--mobile-nav-stack-gap))]'
        : 'max-lg:translate-y-0'"
  >
    <slot />
  </div>
</template>
