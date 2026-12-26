<script setup lang="ts">
import { ownEmojis, quickReactions, reactionTags } from '~~/shared/utils/threads/comment-reactions'
import { buildCommentStream } from '~~/shared/utils/threads/comment-stream'
import type { Commitment } from '~~/shared/types/events'
import type { CommentWithAuthor } from '~~/shared/types/threads'
import type { CommentSelectKind } from '~~/shared/utils/threads/comment-actions'
import type { ThreadCommentsController } from '~/composables/useThreadComments'

// Chat-Strom: `comments` aufsteigend (älteste oben), dazwischen die Zusagen eines
// Events. Folgen, Tage und Kopfzeilen kommen aus `buildCommentStream`.
const props = defineProps<{
  comments: CommentWithAuthor[]
  /** Zusagen eines Events, älteste zuerst. */
  commitments: Commitment[]
  controller: ThreadCommentsController
}>()

const emit = defineEmits<{
  'select-commitments': []
  /** „Antworten“ gewählt, noch im Tipp: Der Aufrufer setzt den Fokus ins Eingabefeld. */
  'reply': [comment: CommentWithAuthor]
}>()

const ownUserId = computed(() => props.controller.user.value?.id ?? null)
const stream = computed(() =>
  buildCommentStream(props.comments, ownUserId.value, new Date(), props.commitments),
)

/** Schnelle Emojis für den offenen Kommentar; leer, wenn niemand (mehr) reagieren darf. */
const openQuickReactions = computed(() =>
  openComment.value && props.controller.canReact(openComment.value)
    ? quickReactions(openComment.value.reactions, ownUserId.value)
    : [],
)

const openOwnEmojis = computed(() => ownEmojis(openComment.value?.reactions ?? [], ownUserId.value))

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

// ─── Wer hat reagiert ─────────────────────────────────────────────────────────
const reactionsId = ref<number | null>(null)
const reactionsFocusTargets = shallowRef<HTMLElement[]>([])

const shownReactions = computed(() => {
  const c = props.comments.find(c => c.id === reactionsId.value && !c.deletedAt)
  return c ? reactionTags(c.reactions, ownUserId.value) : []
})

// Sind alle zurückgenommen, schließt das Sheet und bleibt zu.
watch(shownReactions, (reactions) => {
  if (!reactions.length) reactionsId.value = null
})

function showReactions(id: number, focusTargets: HTMLElement[]) {
  reactionsFocusTargets.value = focusTargets
  reactionsId.value = id
}

function onSelect(kind: CommentSelectKind, id: number) {
  const c = findOpenable(id)
  openId.value = null
  if (!c) return
  if (kind === 'pin' || kind === 'unpin') props.controller.togglePin(c)
  else if (kind === 'reply') emit('reply', c)
  else if (kind === 'edit') props.controller.startEditComment(c)
  else if (kind === 'reactions') showReactions(id, anchor.value ? [anchor.value] : [])
  else props.controller.copyComment(c)
}

// ─── Vom Zitat zum Original ───────────────────────────────────────────────────
const HIGHLIGHT_MS = 2000
const highlightedId = ref<number | null>(null)
let highlightTimer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(highlightTimer))

const list = useTemplateRef<HTMLElement>('list')

function showOriginal(id: number, viaKeyboard: boolean) {
  const row = list.value?.querySelector<HTMLElement>(`[data-comment-id="${id}"]`)
  if (!row) return
  // Lange Kommentare vom Anfang an, sonst stünde ihre Mitte auf dem Bildschirm.
  row.scrollIntoView({
    block: row.offsetHeight > window.innerHeight / 2 ? 'start' : 'center',
    behavior: prefersReducedMotion() ? 'instant' : 'smooth',
  })
  if (viaKeyboard) row.querySelector<HTMLElement>('[tabindex]')?.focus({ preventScroll: true })
  highlightedId.value = id
  clearTimeout(highlightTimer)
  highlightTimer = setTimeout(() => {
    highlightedId.value = null
  }, HIGHLIGHT_MS)
}

function onReact(emoji: string, active: boolean, id: number) {
  openId.value = null
  props.controller.react(id, emoji, active)
}

function onDelete(id: number) {
  openId.value = null
  if (!findOpenable(id)) return
  props.controller.deleteComment(id)
}
</script>

<template>
  <ul ref="list">
    <template
      v-for="item in stream"
      :key="item.type === 'comment' ? item.comment.id : `${item.type}-${item.key}`"
    >
      <li
        v-if="item.type === 'day'"
        class="mt-5.5 -mb-1 text-center text-[13px] leading-4.5 font-semibold text-muted first:mt-0"
      >
        {{ item.label }}
      </li>
      <ThreadsCommitmentRow
        v-else-if="item.type === 'commitments'"
        :people="item.people"
        :own-user-id="ownUserId"
        @select="emit('select-commitments')"
      />
      <ThreadsCommentItem
        v-else
        :entry="item"
        :editing="controller.editingCommentId.value === item.comment.id"
        :saving="controller.savingComment.value"
        :open="openId === item.comment.id"
        :highlighted="highlightedId === item.comment.id"
        :reactions="reactionTags(item.comment.reactions, ownUserId)"
        :can-react="controller.canReact(item.comment)"
        @open="onOpen(item.comment.id, $event)"
        @show-original="showOriginal"
        @cancel-edit="controller.cancelEditComment()"
        @save="controller.saveCommentEdit(item.comment.id, $event)"
        @react="(emoji, active) => controller.react(item.comment.id, emoji, active)"
        @show-reactions="showReactions(item.comment.id, $event)"
      />
    </template>
  </ul>

  <!-- Ein Aktionsmenü pro Liste (höchstens ein Kommentar offen): Dropdown mit Maus, sonst Sheet -->
  <ThreadsCommentActionsMenu
    v-if="finePointer"
    :comment-id="openComment?.id ?? null"
    :actions="openComment ? controller.actionsFor(openComment) : []"
    :reactions="openQuickReactions"
    :own-emojis="openOwnEmojis"
    :anchor="anchor"
    @close="openId = null"
    @select="onSelect"
    @react="onReact"
    @delete="onDelete"
  />
  <ThreadsCommentActions
    v-else
    :comment="openComment"
    :own="openComment ? controller.isOwn(openComment) : false"
    :actions="openComment ? controller.actionsFor(openComment) : []"
    :reactions="openQuickReactions"
    :own-emojis="openOwnEmojis"
    :anchor="anchor"
    @close="openId = null"
    @select="onSelect"
    @react="onReact"
    @delete="onDelete"
  />

  <!-- Nach den Aktionen: Deren Sheet muss zuerst schließen, damit „Zurück“ stimmt. -->
  <ThreadsReactionSheet
    :reactions="shownReactions"
    :return-focus="() => reactionsFocusTargets.find(el => el.isConnected)"
    @close="reactionsId = null"
  />
</template>
