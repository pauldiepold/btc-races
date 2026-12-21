<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'

// „Wichtig"-Block: angeheftete Kommentare zusätzlich zur normalen Position.
// Abstand zum Umfeld (mt-6 / mb-6) setzt der Aufrufer per `class`.
defineProps<{ comments: CommentWithAuthor[] }>()
</script>

<template>
  <section
    v-if="comments.length > 0"
    class="rounded-[--ui-radius] border border-primary/30 bg-primary/5 p-3 flex gap-2.5"
  >
    <UIcon
      name="i-ph-push-pin-fill"
      class="size-4 mt-0.5 shrink-0 text-primary"
      aria-label="Wichtig"
    />
    <ul class="min-w-0 flex-1 divide-y divide-primary/20">
      <li
        v-for="pinned in comments"
        :key="`pinned-${pinned.id}`"
        class="text-sm py-2 first:pt-0 last:pb-0"
      >
        <div class="mb-1 text-xs font-semibold text-primary">
          {{ pinned.authorName ?? 'Unbekannt' }}<template v-if="pinned.authorIsAdmin">
            · Admin
          </template>
        </div>
        <ThreadsMarkdownBody :source="pinned.body" />
      </li>
    </ul>
  </section>
</template>
