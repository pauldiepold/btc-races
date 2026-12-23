<script setup lang="ts">
import type { ThreadListItem } from '~~/shared/types/threads'

/** Beiträge und Event-Threads als Zeilen, samt Platzhaltern, Ladefehler und leerer Liste. */
defineProps<{
  /** `null`, solange keine Liste da ist. */
  threads: ThreadListItem[] | null
  /** Aus `useToday`, für „Gestern“ und Wochentage */
  today: Date
  /** Laden fehlgeschlagen, zählt nur ohne Liste. */
  failed: boolean
  /** Bei leerer Liste den Button „Ersten Beitrag schreiben“ zeigen. */
  canCreate: boolean
}>()

defineEmits<{ retry: [], create: [] }>()
</script>

<template>
  <div>
    <ul v-if="threads?.length">
      <li
        v-for="(thread, i) in threads"
        :key="thread.id"
      >
        <ThreadsThreadListRow
          :thread="thread"
          :today="today"
          :divider="i < threads.length - 1"
        />
      </li>
    </ul>

    <AppEmptyState
      v-else-if="threads"
      icon="i-ph-chats-circle"
      title="Noch keine Beiträge"
    >
      <UButton
        v-if="canCreate"
        label="Ersten Beitrag schreiben"
        class="h-11 px-4 text-base font-bold"
        @click="$emit('create')"
      />
    </AppEmptyState>

    <AppEmptyState
      v-else-if="failed"
      role="alert"
      icon="i-ph-wifi-slash"
      title="Beiträge konnten nicht geladen werden"
      description="Prüfe deine Verbindung und versuche es noch einmal."
    >
      <UButton
        label="Erneut versuchen"
        class="h-11 px-4 text-base font-bold"
        @click="$emit('retry')"
      />
    </AppEmptyState>

    <ThreadsThreadListSkeleton v-else />
  </div>
</template>
