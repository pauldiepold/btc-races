<script setup lang="ts">
/** Anzahl offener LADV-Todos als Wert am Ende einer Zeile. Lädt beim Einhängen; ohne Todos, beim ersten Laden und bei Fehlern leer. */
const { todos, outdated } = useLadvTodos({ extra: true })
</script>

<template>
  <span
    v-if="todos?.length && !outdated"
    class="font-display font-medium text-muted"
  >{{ todos.length }}<span class="sr-only"> offen</span></span>
</template>
