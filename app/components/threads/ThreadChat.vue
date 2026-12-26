<script setup lang="ts">
import type { Commitment } from '~~/shared/types/events'
import type { CommentWithAuthor, Thread } from '~~/shared/types/threads'
import { hasNewComment } from '~~/shared/utils/threads/comment-polling'

/**
 * Chat eines Threads auf einer eigenen Seite: angehefteter Kommentar fest oben, Strom,
 * Eingabe fest unten. Es scrollt die Seite, nicht der Chat. Nach eigenem Senden geht es
 * ans Ende, bei Polling-Updates nicht. Solange das Ende nicht zu sehen ist, führt ein
 * Pfeil über der Eingabe dorthin.
 *
 * Die Seite lädt die Daten, bringt die Kopfleiste (`AppTopBar`) mit und setzt
 * `mobileNav: false` in ihren Meta-Angaben, mit `start="end"` auch `scrollToTop: false`.
 * Eine Mindesthöhe per `class` hält die Eingabe auch bei wenigen Kommentaren unten.
 */
const props = defineProps<{
  thread: Thread
  /** Lädt die Kommentare neu; behält den alten Stand, wenn das scheitert. */
  reload: () => Promise<unknown>
  /** Die Kommentare stammen aus dem Cache: beim Öffnen gleich neu laden. */
  stale?: boolean
  /** Wo die Seite beim Öffnen steht. Bei `beginning` scrollt der Chat nicht selbst. Gilt beim Einhängen. */
  start: 'beginning' | 'end'
  /** Nur bei Events: wer zugesagt hat, älteste zuerst. Steht zwischen den Kommentaren. */
  commitments?: Commitment[]
}>()

const emit = defineEmits<{
  /** Tipp auf eine Zeile mit Zusagen */
  'select-commitments': []
}>()

defineSlots<{
  /** Inhalt über dem angehefteten Kommentar; scrollt mit weg. */
  intro?: () => unknown
}>()

/** Aufsteigend, älteste zuerst. */
const comments = defineModel<CommentWithAuthor[]>('comments', { required: true })

const controller = useThreadComments({
  threadId: () => props.thread.id,
  thread: toRef(props, 'thread'),
  comments,
  refresh: () => props.reload(),
})
// Der Server lässt höchstens einen gelten.
const pinned = computed(() => controller.pinnedComments.value.at(0) ?? null)

usePolledComments(() => props.thread.deletedAt ? null : props.thread.id, comments)

// ─── Start und Ende ───────────────────────────────────────────────────────────
const root = useTemplateRef<HTMLElement>('root')
const { atEnd, updateAtEnd, scrollToEnd } = useChatEnd(root)
defineExpose({ scrollToEnd })

onMounted(async () => {
  if (props.start !== 'end') return
  await nextTick()
  scrollToEnd()
  // Mit den nachgeladenen Schriften brechen Zeilen anders um.
  const y = window.scrollY
  await document.fonts.ready
  if (window.scrollY === y) scrollToEnd()
})

onMounted(async () => {
  if (!props.stale) return
  // Was seit dem Stand aus dem Cache dazukam, gehört noch zum Öffnen: Wer am Ende steht, bleibt dort.
  const stop = watch(comments, async () => {
    if (props.start !== 'end' || !updateAtEnd()) return
    await nextTick()
    scrollToEnd()
  })
  await props.reload()
  await nextTick()
  stop()
})

// ─── Pfeil zum neuesten Kommentar ─────────────────────────────────────────────
/** Unterhalb des Bildschirms ist ein Kommentar dazugekommen. */
const hasUnseen = ref(false)
/** Das eigene Senden führt schon ans Ende, der Pfeil soll dabei nicht aufblitzen. */
const sentAway = ref(false)
const showArrow = computed(() => !atEnd.value && !sentAway.value)

watch(comments, async (after, before) => {
  if (!hasNewComment(before, after, controller.user.value?.id ?? null)) return
  await nextTick()
  if (!updateAtEnd()) hasUnseen.value = true
})
// Etiketten mit Reaktionen machen den Verlauf höher. Wer am Ende steht, soll sie unter dem
// letzten Kommentar sehen und bleibt dort. Läuft vor dem Rendern, misst also den alten Stand.
watch(controller.shownComments, async (after, before) => {
  if (after.length !== before.length || !updateAtEnd()) return
  await nextTick()
  scrollToEnd()
})
// `sync`: Beim Öffnen folgt gleich im selben Tick der Sprung ans Ende.
watch(atEnd, (reached) => {
  if (reached) hasUnseen.value = false
}, { flush: 'sync' })

async function send(body: string): Promise<boolean> {
  const sent = await controller.sendComment(body)
  if (sent) {
    sentAway.value = true
    await nextTick()
    scrollToEnd('smooth').then(() => {
      sentAway.value = false
    })
  }
  return sent
}

// ─── Antworten ────────────────────────────────────────────────────────────────
const composer = useTemplateRef('composer')

function startReply(comment: CommentWithAuthor) {
  controller.startReply(comment)
  composer.value?.focus()
}

// Der Bezug macht die Eingabe höher. Wer am Ende steht, bleibt dort. Läuft vor dem Rendern.
watch(() => controller.replyTo.value !== null, async () => {
  if (!updateAtEnd()) return
  await nextTick()
  scrollToEnd()
})

// Verschwindet der Pfeil mit dem Fokus darauf, geht dieser an den neuesten Kommentar. Nicht
// ins Eingabefeld: Das öffnete die Tastatur.
const arrow = useTemplateRef<HTMLElement>('arrow')
const list = useTemplateRef<HTMLElement>('list')
watch(showArrow, (shown) => {
  if (shown || !arrow.value || document.activeElement !== arrow.value) return
  const bubbles = list.value?.querySelectorAll<HTMLElement>('[role=button]')
  bubbles?.item(bubbles.length - 1)?.focus({ preventScroll: true })
})

// ─── Bildschirmtastatur ───────────────────────────────────────────────────────
const area = useAreaAboveKeyboard(ref(true))
const keyboardOpen = computed(() => !!area.value)

// Die Eingabe rückt über die Tastatur, und am Ende der Seite kommt gleich viel Platz
// dazu. So verdeckt sie dort nicht die letzten Kommentare.
const bottomOffset = computed(() => area.value ? `${area.value.bottom}px` : undefined)

// Wer am Ende steht, wenn die Tastatur aufgeht, soll es auch danach sehen.
watch(keyboardOpen, async (isOpen) => {
  if (!isOpen || !updateAtEnd()) return
  await nextTick()
  scrollToEnd()
})

// Wird ein Kommentar bearbeitet, gehört der knappe Platz über der Tastatur ihm.
const composerHidden = computed(() => keyboardOpen.value && controller.editingCommentId.value !== null)
</script>

<template>
  <div
    ref="root"
    class="flex flex-col"
    :style="{ paddingBottom: bottomOffset }"
  >
    <slot name="intro" />

    <!-- Unter `intro` hat die Zeile auch oben eine Linie. Klebt sie, verschwindet diese hinter der Kopfleiste. -->
    <div
      v-if="pinned"
      data-sticky-bar="top"
      class="sticky z-20 border-b border-default bg-default"
      :class="$slots.intro ? 'top-[calc(var(--app-top-bar-bottom)-1px)] border-t' : 'top-(--app-top-bar-bottom)'"
    >
      <ThreadsPinnedCommentBar :comment="pinned" />
    </div>

    <!-- `scroll-m*`: Mit der Tastatur Angesteuertes soll nicht hinter den festen Zeilen landen. -->
    <div
      ref="list"
      class="flex-1 px-3 pb-4 [&_:is(button,textarea,a,[role=button])]:scroll-mt-40 [&_:is(button,textarea,a,[role=button])]:scroll-mb-28"
      :class="$slots.intro && !comments.length ? '' : 'pt-4'"
    >
      <ThreadsCommentList
        v-if="comments.length || commitments?.length"
        :comments="controller.shownComments.value"
        :commitments="commitments ?? []"
        :controller="controller"
        @reply="startReply"
        @select-commitments="emit('select-commitments')"
      />
      <p
        v-if="!comments.length"
        class="text-muted"
        :class="$slots.intro ? 'px-1' : 'py-10 text-center text-sm'"
      >
        Noch keine Kommentare. Schreib den ersten.
      </p>
    </div>

    <!-- Über der angehefteten Zeile: Unter langem `intro` läge sie sonst auf dem Pfeil. -->
    <div
      data-sticky-bar="bottom"
      class="sticky bottom-0 z-30 border-t border-default bg-default pt-1.5 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]"
      :class="[
        keyboardOpen ? 'pb-1.5' : 'pb-[max(0.375rem,env(safe-area-inset-bottom))]',
        composerHidden ? 'invisible' : '',
      ]"
      :style="{ bottom: bottomOffset }"
    >
      <!-- `mousedown.prevent`: Ein Tipp lässt den Fokus im Eingabefeld, die Tastatur bleibt offen. -->
      <Transition
        enter-active-class="transition-opacity duration-150"
        enter-from-class="opacity-0"
        leave-active-class="transition-opacity duration-150"
        leave-to-class="opacity-0"
      >
        <button
          v-if="showArrow"
          ref="arrow"
          type="button"
          :aria-label="hasUnseen ? 'Zum neuesten Kommentar, neu dazugekommen' : 'Zum neuesten Kommentar'"
          class="floating-surface absolute right-[max(1rem,env(safe-area-inset-right))] bottom-full mb-3 flex size-11 items-center justify-center rounded-full text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          @mousedown.prevent
          @click="scrollToEnd('smooth')"
        >
          <UIcon
            name="i-ph-arrow-down"
            class="size-5"
          />
          <span
            v-if="hasUnseen"
            class="absolute top-0 right-0 size-3 rounded-full border-2 border-(--ui-bg) bg-primary"
          />
        </button>
      </Transition>
      <ThreadsCommentComposer
        ref="composer"
        :submit="send"
        :reply-to="controller.replyTo.value"
        @cancel-reply="controller.cancelReply()"
      />
    </div>
  </div>
</template>
