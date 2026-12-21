<script setup lang="ts">
import { buildCommentStream, olderCommentsLabel } from '~~/shared/utils/comment-stream'
import type { CommentWithAuthor } from '~~/shared/types/threads'
import type { ThreadCommentsController } from '~/composables/useThreadComments'

// Chat-Strom: `comments` aufsteigend (älteste oben). Folgen, Tages-Trenner und
// Zeitzeilen kommen aus `buildCommentStream`. `listClass` steuert nur den Abstand
// der Liste (z. B. `mt-6`).
const props = defineProps<{
  comments: CommentWithAuthor[]
  controller: ThreadCommentsController
  listClass?: string
  /** Nur die letzten N Kommentare zeigen; Einblenden ist clientseitig und bleibt bestehen. */
  windowSize?: number
}>()

const expanded = ref(false)

const built = computed(() =>
  buildCommentStream(
    props.comments,
    props.controller.user.value?.id ?? null,
    new Date(),
    expanded.value ? undefined : props.windowSize,
  ),
)
const stream = computed(() => built.value.items)
</script>

<template>
  <div
    v-if="comments.length === 0"
    class="text-center py-10 text-muted"
  >
    <p class="text-sm">
      Noch keine Kommentare — schreib den ersten.
    </p>
  </div>

  <ul
    v-else
    :class="listClass"
  >
    <li v-if="built.hiddenCount > 0">
      <UButton
        color="neutral"
        variant="soft"
        size="sm"
        block
        class="mb-4"
        :label="olderCommentsLabel(built.hiddenCount)"
        @click="expanded = true"
      />
    </li>
    <template
      v-for="item in stream"
      :key="item.type === 'day' ? `day-${item.key}` : item.comment.id"
    >
      <li
        v-if="item.type === 'day'"
        class="flex items-center gap-3 my-4 first:mt-0"
        role="separator"
      >
        <span class="h-px flex-1 bg-default" />
        <span class="text-[11px] font-semibold uppercase tracking-wider text-muted">
          {{ item.label }}
        </span>
        <span class="h-px flex-1 bg-default" />
      </li>
      <ThreadsCommentItem
        v-else
        :entry="item"
        :can-edit="controller.canEditComment(item.comment)"
        :can-delete="controller.canDeleteComment(item.comment)"
        :can-pin="controller.canPinComment(item.comment)"
        :editing="controller.editingCommentId.value === item.comment.id"
        :pinning="controller.pinningCommentId.value === item.comment.id"
        :saving="controller.savingComment.value"
        @edit="controller.startEditComment(item.comment)"
        @cancel-edit="controller.cancelEditComment()"
        @save="controller.saveCommentEdit(item.comment.id, $event)"
        @delete="controller.deleteComment(item.comment.id)"
        @toggle-pin="controller.togglePin(item.comment)"
      />
    </template>
  </ul>
</template>
