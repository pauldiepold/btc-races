<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'

// „Wichtig"-Block: angeheftete Kommentare zusätzlich zur normalen Position.
// Abstand zum Umfeld (mt-6 / mb-6) setzt der Aufrufer per `class`.
defineProps<{ comments: CommentWithAuthor[] }>()
</script>

<template>
  <section
    v-if="comments.length > 0"
    class="rounded-[--ui-radius] border border-primary/30 bg-primary/5 p-3"
  >
    <div class="flex items-center gap-1.5 mb-2 text-xs font-medium text-primary">
      <UIcon
        name="i-ph-push-pin-fill"
        class="size-3.5"
      />
      Wichtig
    </div>
    <ul class="space-y-3">
      <li
        v-for="pinned in comments"
        :key="`pinned-${pinned.id}`"
        class="text-sm"
      >
        <div class="flex items-baseline gap-2 mb-1">
          <span class="text-xs font-medium text-default">
            {{ pinned.authorName ?? 'Unbekannt' }}
          </span>
          <span class="text-xs text-muted">
            {{ relativeTime(pinned.createdAt) }}
          </span>
        </div>
        <ThreadsMarkdownBody :source="pinned.body" />
      </li>
    </ul>
  </section>
</template>
