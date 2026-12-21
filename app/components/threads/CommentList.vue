<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'
import type { ThreadCommentsController } from '~/composables/useThreadComments'

// Liste in der vom Aufrufer gewünschten Reihenfolge (aufsteigend/absteigend).
// `listClass` steuert nur den Abstand der Liste (z. B. `mt-6`).
defineProps<{
  comments: CommentWithAuthor[]
  controller: ThreadCommentsController
  listClass?: string
}>()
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
    class="space-y-4"
    :class="listClass"
  >
    <ThreadsCommentItem
      v-for="comment in comments"
      :key="comment.id"
      :comment="comment"
      :own="controller.isOwn(comment)"
      :can-edit="controller.canEditComment(comment)"
      :can-delete="controller.canDeleteComment(comment)"
      :can-pin="controller.canPinComment(comment)"
      :editing="controller.editingCommentId.value === comment.id"
      :pinning="controller.pinningCommentId.value === comment.id"
      :saving="controller.savingComment.value"
      @edit="controller.startEditComment(comment)"
      @cancel-edit="controller.cancelEditComment()"
      @save="controller.saveCommentEdit(comment.id, $event)"
      @delete="controller.deleteComment(comment.id)"
      @toggle-pin="controller.togglePin(comment)"
    />
  </ul>
</template>
