<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'
import { sheetTimeLabel } from '~~/shared/utils/threads/comment-stream'
import { markdownToLine } from '~~/shared/utils/markdown'

/** Angehefteter Kommentar in einer Zeile; ein Tipp zeigt ihn ganz. */
const props = defineProps<{ comment: CommentWithAuthor }>()

const open = ref(false)

const line = computed(() => markdownToLine(props.comment.body))
const byline = computed(() =>
  `${props.comment.authorName ?? 'Unbekannt'} · ${sheetTimeLabel(props.comment.createdAt, new Date())}`,
)
</script>

<template>
  <button
    type="button"
    aria-haspopup="dialog"
    class="flex min-h-11 w-full items-center gap-2.5 px-4 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented"
    @click="open = true"
  >
    <UIcon
      name="i-ph-push-pin-fill"
      class="size-4 shrink-0 text-(--accent-text)"
    />
    <span class="sr-only">Angehefteter Kommentar:</span>
    <span class="min-w-0 flex-1 truncate text-sm">{{ line }}</span>
    <UIcon
      name="i-ph-caret-right"
      class="size-[18px] shrink-0 text-muted"
    />
  </button>

  <AppSheet
    v-model:open="open"
    title="Angehefteter Kommentar"
  >
    <p class="mb-2 text-sm text-muted">
      {{ byline }}
    </p>
    <ThreadsMarkdownBody
      :source="comment.body"
      class="wrap-anywhere"
    />
  </AppSheet>
</template>
