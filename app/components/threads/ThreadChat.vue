<script setup lang="ts">
import type { CommentWithAuthor, Thread } from '~~/shared/types/threads'

/**
 * Chat eines Threads auf einer eigenen Seite: angehefteter Kommentar fest oben, Strom,
 * Eingabe fest unten. Es scrollt die Seite, nicht der Chat. Beim Einhängen und nach
 * eigenem Senden geht es ans Ende, bei Polling-Updates nicht.
 *
 * Die Seite lädt die Daten, bringt die Kopfleiste (`AppTopBar`) mit und setzt
 * `mobileNav: false` und `scrollToTop: false` in ihren Meta-Angaben. Eine Mindesthöhe
 * per `class` hält die Eingabe auch bei wenigen Kommentaren unten.
 */
const props = defineProps<{
  thread: Thread
  /** Lädt die Kommentare neu; behält den alten Stand, wenn das scheitert. */
  reload: () => Promise<unknown>
  /** Die Kommentare stammen aus dem Cache: beim Öffnen gleich neu laden. */
  stale?: boolean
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

// ─── Ans Ende scrollen ────────────────────────────────────────────────────────
const root = useTemplateRef<HTMLElement>('root')

// Nicht ans Seitenende: Am Desktop folgt darunter noch der Footer.
function scrollToEnd(behavior: ScrollBehavior = 'instant') {
  root.value?.scrollIntoView({ block: 'end', behavior })
}

onMounted(async () => {
  await nextTick()
  scrollToEnd()
  // Mit den nachgeladenen Schriften brechen Zeilen anders um.
  const y = window.scrollY
  await document.fonts.ready
  if (window.scrollY === y) scrollToEnd()
})

// Was seit dem Stand aus dem Cache dazukam, gehört noch zum Öffnen: Wer am Ende steht, bleibt dort.
const isAtEnd = () => (root.value?.getBoundingClientRect().bottom ?? Infinity) <= window.innerHeight + 8

onMounted(async () => {
  if (!props.stale) return
  const stop = watch(comments, async () => {
    if (!isAtEnd()) return
    await nextTick()
    scrollToEnd()
  })
  await props.reload()
  await nextTick()
  stop()
})

async function send(body: string): Promise<boolean> {
  const sent = await controller.sendComment(body)
  if (sent) {
    await nextTick()
    scrollToEnd(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')
  }
  return sent
}

// ─── Bildschirmtastatur ───────────────────────────────────────────────────────
const area = useAreaAboveKeyboard(ref(true))
const keyboardOpen = computed(() => !!area.value)

// Die Eingabe rückt über die Tastatur, und am Ende der Seite kommt gleich viel Platz
// dazu. So verdeckt sie dort nicht die letzten Kommentare.
const bottomOffset = computed(() => area.value ? `${area.value.bottom}px` : undefined)

// Wer am Ende steht, wenn die Tastatur aufgeht, soll es auch danach sehen.
watch(keyboardOpen, async (isOpen) => {
  if (!isOpen || !isAtEnd()) return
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
    <div
      v-if="pinned"
      class="sticky top-(--app-top-bar-bottom) z-20 border-b border-default bg-default"
    >
      <ThreadsPinnedCommentBar :comment="pinned" />
    </div>

    <!-- `scroll-m*`: Mit der Tastatur Angesteuertes soll nicht hinter den festen Zeilen landen. -->
    <div class="flex-1 px-4 py-4 [&_:is(button,textarea,a,[role=button])]:scroll-mt-40 [&_:is(button,textarea,a,[role=button])]:scroll-mb-28">
      <ThreadsCommentList
        :comments="comments"
        :controller="controller"
      />
    </div>

    <div
      class="sticky bottom-0 z-10 border-t border-default bg-default pt-2 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))]"
      :class="[
        keyboardOpen ? 'pb-2' : 'pb-[max(0.5rem,env(safe-area-inset-bottom))]',
        composerHidden ? 'invisible' : '',
      ]"
      :style="{ bottom: bottomOffset }"
    >
      <ThreadsCommentComposer :submit="send" />
    </div>
  </div>
</template>
