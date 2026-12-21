<script setup lang="ts">
import { buildCommentStream, olderCommentsLabel } from '~~/shared/utils/comment-stream'
import type { CommentWithAuthor } from '~~/shared/types/threads'
import type { CommentSelectKind } from '~~/shared/utils/comment-actions'
import type { ThreadCommentsController } from '~/composables/useThreadComments'

// Chat-Strom: `comments` aufsteigend (älteste oben). Gruppen, Tages-Trenner und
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

// Pro Liste ist höchstens ein Kommentar „offen" (Aktions-Sheet).
const openId = ref<number | null>(null)
const finePointer = useFinePointer()
const anchor = shallowRef<HTMLElement | null>(null)

const openComment = computed(() =>
  props.comments.find(c => c.id === openId.value && !c.deletedAt) ?? null,
)

// Wird der offene Kommentar per Polling gelöscht, schließt das Sheet.
watch(openComment, (c) => {
  if (!c) openId.value = null
})

function onOpen(id: number, bubble: HTMLElement) {
  anchor.value = bubble
  openId.value = id
}

// Die Aktionen melden die Kommentar-Id selbst mit: Sheet/Menü können vor der
// Auswahl bereits `close` gemeldet haben (openId ist dann schon null).
function findOpenable(id: number) {
  return props.comments.find(c => c.id === id && !c.deletedAt) ?? null
}

function onSelect(kind: CommentSelectKind, id: number) {
  const c = findOpenable(id)
  openId.value = null
  if (!c) return
  if (kind === 'pin' || kind === 'unpin') props.controller.togglePin(c)
  else if (kind === 'edit') props.controller.startEditComment(c)
  else props.controller.copyComment(c)
}

function onDelete(id: number) {
  openId.value = null
  if (!findOpenable(id)) return
  props.controller.deleteComment(id)
}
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
      v-for="(item, index) in stream"
      :key="item.type === 'day' ? `day-${item.key}` : item.comment.id"
    >
      <li
        v-if="item.type === 'day'"
        class="flex items-center gap-3 my-4 first:mt-0"
        :class="index === 0 && built.hiddenCount > 0 ? 'mt-0' : ''"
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
        :editing="controller.editingCommentId.value === item.comment.id"
        :saving="controller.savingComment.value"
        :open="openId === item.comment.id"
        @open="onOpen(item.comment.id, $event)"
        @cancel-edit="controller.cancelEditComment()"
        @save="controller.saveCommentEdit(item.comment.id, $event)"
      />
    </template>
  </ul>

  <!-- Ein Aktionsmenü pro Liste (höchstens ein Kommentar offen): Dropdown mit Maus, sonst Sheet -->
  <ThreadsCommentActionsMenu
    v-if="finePointer"
    :comment-id="openComment?.id ?? null"
    :actions="openComment ? controller.actionsFor(openComment) : []"
    :anchor="anchor"
    @close="openId = null"
    @select="onSelect"
    @delete="onDelete"
  />
  <ThreadsCommentActions
    v-else
    :comment="openComment"
    :own="openComment ? controller.isOwn(openComment) : false"
    :actions="openComment ? controller.actionsFor(openComment) : []"
    :anchor="anchor"
    @close="openId = null"
    @select="onSelect"
    @delete="onDelete"
  />
</template>
