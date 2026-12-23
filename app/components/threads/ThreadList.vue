<script setup lang="ts">
import type { RoomSlug, ThreadListItem } from '~~/shared/types/threads'
import { roomTitle } from '~~/shared/utils/rooms'

/**
 * Beiträge und Event-Threads als Zeilen, samt Platzhaltern, Ladefehler und leerer Liste.
 * Klebt etwas über ihr, setzt die Seite dessen Unterkante als `--thread-list-top`.
 */
defineProps<{
  /** `null`, solange keine Liste da ist. */
  threads: ThreadListItem[] | null
  /** Aus `useToday`, für „Gestern“ und Wochentage */
  today: Date
  /** Laden fehlgeschlagen, zählt nur ohne Liste. */
  failed: boolean
  /** Gewählter Raum, die leere Liste nennt ihn. */
  room: RoomSlug | null
  /** Bei leerer Liste den Button „Ersten Beitrag schreiben“ zeigen. */
  canCreate: boolean
}>()

defineEmits<{ retry: [], create: [] }>()
</script>

<template>
  <div class="scroll-mt-(--thread-list-top)">
    <!-- `scroll-mt` auch an den Zeilen: Mit Tastatur angesteuerte bleiben nicht unter dem Klebenden liegen. -->
    <ul v-if="threads?.length">
      <li
        v-for="(thread, i) in threads"
        :key="thread.id"
      >
        <ThreadsThreadListRow
          :thread="thread"
          :today="today"
          :divider="i < threads.length - 1"
          class="scroll-mt-(--thread-list-top)"
        />
      </li>
    </ul>

    <AppEmptyState
      v-else-if="threads"
      icon="i-ph-chats-circle"
      :title="room ? `Noch keine Beiträge in „${roomTitle(room)}“` : 'Noch keine Beiträge'"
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
