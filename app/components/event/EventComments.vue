<script setup lang="ts">
import type { CommentWithAuthor, Thread } from '~~/shared/types/threads'

const props = defineProps<{ eventId: string }>()

// Strom aufsteigend (ADR 0007), nur die letzten 6 sichtbar, Eingabe unter dem Strom (nicht sticky).
// Kein Auto-Scroll — die Event-Detailseite scrollt schon genug, ungewollter Sprung wäre störend.
const WINDOW_SIZE = 6
const commentCount = computed(() => (commentsAsc.value ?? []).filter(c => c.deletedAt === null).length)

// useRequestFetch statt $fetch: reicht beim SSR den Session-Cookie weiter —
// sonst 401 im Server-Render und leere Daten bis zum ersten Client-Refresh.
const requestFetch = useRequestFetch()

const { data: thread, error: threadError } = await useFetch<Thread>(
  () => `/api/events/${props.eventId}/thread`,
)

const threadId = computed(() => thread.value?.id ?? null)

const { data: commentsAsc, refresh: refreshComments } = await useAsyncData<CommentWithAuthor[]>(
  () => `event-thread-comments-${threadId.value ?? 'none'}`,
  async () => {
    if (!threadId.value) return []
    return await requestFetch<CommentWithAuthor[]>(`/api/threads/${threadId.value}/comments`)
  },
  { default: () => [], watch: [threadId] },
)

// Live-Aktualisierung per Polling — mergt neue Kommentare in den aufsteigenden
// Stand. Kein Auto-Scroll.
usePolledComments(threadId, commentsAsc)

const tc = useThreadComments({
  threadId,
  thread,
  comments: commentsAsc,
  refresh: refreshComments,
})

// Anker-Scroll (#kommentare): bewusst eigener Watcher statt Nuxt-scrollBehavior.
// Der Router scrollt, sobald die Seite finalisiert ist — dann ist der async
// nachladende Kommentarbereich evtl. noch nicht im DOM (v. a. beim Kaltstart
// der PWA über einen Push). Diese Komponente mountet erst nach den awaits,
// das Element existiert also garantiert; zusätzlich reagieren wir auf
// Hash-Wechsel auf derselben Seite.
const route = useRoute()
function scrollToAnchor() {
  if (route.hash !== `#${EVENT_COMMENTS_ANCHOR_ID}`) return
  document.getElementById(EVENT_COMMENTS_ANCHOR_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
onMounted(() => nextTick(scrollToAnchor))
watch(() => route.hash, () => nextTick(scrollToAnchor))
</script>

<template>
  <section
    v-if="!threadError"
    :id="EVENT_COMMENTS_ANCHOR_ID"
    class="mt-12 scroll-mt-[calc(var(--app-top-bar-height)+1rem)] lg:scroll-mt-[calc(var(--ui-header-height)+1rem)]"
  >
    <div class="flex items-center justify-between mb-4">
      <h2 class="font-display font-semibold text-highlighted text-lg">
        Kommentare
        <span
          v-if="commentCount > 0"
          class="text-muted font-normal"
        >({{ commentCount }})</span>
      </h2>
      <ThreadsThreadOverrideMenu
        v-if="tc.user.value"
        :thread-id="threadId"
      />
    </div>

    <!-- Wichtig-Block: angeheftete Kommentare zusätzlich oberhalb des Streams -->
    <ThreadsPinnedComments
      :comments="tc.pinnedComments.value"
      class="mt-6"
    />

    <ThreadsCommentList
      :comments="commentsAsc ?? []"
      :controller="tc"
      :window-size="WINDOW_SIZE"
      list-class="mt-6"
    />

    <ThreadsCommentComposer
      :submit="tc.sendComment"
      :disabled="threadId === null"
      class="mt-6"
    />
  </section>
</template>
