<script setup lang="ts">
import { NEWEST_COMMENT_HASH } from '~~/shared/utils/thread-reference'

// Mit `#neueste` setzt der Chat den Scroll-Stand selbst: Er beginnt am Ende.
definePageMeta({
  title: 'Beitrag',
  layout: 'subpage',
  mobileNav: false,
  scrollToTop: to => to.hash !== NEWEST_COMMENT_HASH,
})

const route = useRoute()
const id = route.params.id as string
const back = useBackLink({ to: '/beitraege', label: 'Beiträge' })
const requestEvent = useRequestEvent()

const { loaded, thread, post, comments, commentCount, error, status, refresh, reload, fromCache } = useThreadPost(id)
await loaded

/** `idle`: Vorwärts beginnt das Laden erst beim Einhängen der Seite. */
const state = computed<'chat' | 'loading' | 'deleted' | 'missing' | 'failed'>(() => {
  if (thread.value) {
    if (thread.value.deletedAt) return 'deleted'
    // Event-Threads haben ihre eigene Seite, unter dieser Adresse gibt es sie nicht.
    return thread.value.eventId === null ? 'chat' : 'missing'
  }
  if (status.value === 'pending' || status.value === 'idle') return 'loading'
  // 400: keine Zahl in der Adresse
  return [400, 404].includes(error.value?.statusCode ?? 0) ? 'missing' : 'failed'
})
if (requestEvent && state.value === 'missing') setResponseStatus(requestEvent, 404)

useHead({ title: () => `${post.value?.title ?? 'Beitrag'} | Berlin Track Club` })

// Ohne Eingabe am unteren Rand ist dort Platz für die Navigation.
onMounted(() => {
  watch(state, (current) => {
    route.meta.mobileNav = current !== 'chat' && current !== 'loading'
  }, { immediate: true })
})

// Titel in der Kopfleiste, sobald der große Titel weggescrollt ist
const postElement = useTemplateRef('postElement')
const titleElement = computed(() => postElement.value?.titleElement ?? null)

// ─── Neuester Kommentar ───────────────────────────────────────────────────────
const chat = useTemplateRef('chat')
const start = computed(() => route.hash === NEWEST_COMMENT_HASH ? 'end' : 'beginning')

/** Der Beitrag ist schon offen, und ein Link oder eine Benachrichtigung führt zum neuesten Kommentar. */
async function showNewest() {
  await reload()
  await nextTick()
  chat.value?.scrollToEnd('smooth')
}

watch(start, value => value === 'end' && showNewest())

// Der Service Worker holt bei offenem Beitrag nur die App nach vorn und meldet, welcher Link es war.
function onServiceWorkerMessage({ data }: MessageEvent) {
  if (data?.type === 'notification-opened' && data.hash === NEWEST_COMMENT_HASH) showNewest()
}
onMounted(() => navigator.serviceWorker?.addEventListener('message', onServiceWorkerMessage))
onBeforeUnmount(() => navigator.serviceWorker?.removeEventListener('message', onServiceWorkerMessage))
</script>

<template>
  <div class="lg:[--app-top-bar-bottom:var(--ui-header-height)]">
    <!-- Am Desktop scrollt die Kopfleiste weg, der angeheftete Kommentar klebt direkt unter der Kopfnavigation. -->
    <AppTopBar
      :title="post?.title ?? ''"
      :title-element="titleElement"
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    >
      <template #actions>
        <ThreadsThreadOverrideButton
          v-if="thread && state === 'chat'"
          :thread-id="thread.id"
        />
        <ThreadsThreadAdminMenu
          v-if="thread && state === 'chat'"
          :thread="thread"
          :comment-count="commentCount"
        />
      </template>
    </AppTopBar>

    <div class="mx-auto w-full max-w-(--app-column-width)">
      <ThreadsThreadChat
        v-if="thread && state === 'chat'"
        ref="chat"
        v-model:comments="comments"
        :thread="thread"
        :reload="reload"
        :stale="fromCache"
        :start="start"
        class="min-h-[calc(100dvh-var(--app-top-bar-bottom))]"
      >
        <template #intro>
          <ThreadsThreadPost
            ref="postElement"
            :post="thread"
            :comment-count="commentCount"
          />
        </template>
      </ThreadsThreadChat>

      <!-- Gleicher Aufbau wie der Chat, damit beim Wechsel nichts springt -->
      <div
        v-else-if="state === 'loading'"
        class="flex min-h-[calc(100dvh-var(--app-top-bar-bottom))] flex-col"
      >
        <ThreadsThreadPost
          v-if="post"
          ref="postElement"
          :post="post"
          :comment-count="commentCount"
        />
        <div
          role="status"
          :aria-label="post ? 'Kommentare werden geladen' : 'Beitrag wird geladen'"
        >
          <ThreadsThreadPostSkeleton v-if="!post" />
          <ThreadsCommentListSkeleton v-else-if="commentCount" />
        </div>
        <!-- `inert`: Was man hier schon tippte, ginge beim Wechsel zum Chat verloren. -->
        <div
          inert
          class="sticky bottom-0 mt-auto border-t border-default bg-default pt-2 pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))]"
        >
          <ThreadsCommentComposer :submit="async () => false" />
        </div>
      </div>

      <AppEmptyState
        v-else-if="state === 'deleted' || state === 'missing'"
        role="status"
        :icon="state === 'deleted' ? 'i-ph-trash' : 'i-ph-magnifying-glass'"
        :title="state === 'deleted' ? 'Dieser Beitrag wurde gelöscht' : 'Diesen Beitrag gibt es nicht'"
      >
        <UButton
          label="Alle Beiträge"
          to="/beitraege"
          replace
          class="h-11 px-4 text-base font-bold"
        />
      </AppEmptyState>

      <template v-else>
        <!-- Aus der Liste kommend ist der Text schon da, dann fehlen nur die Kommentare. -->
        <ThreadsThreadPost
          v-if="post"
          ref="postElement"
          :post="post"
          :comment-count="commentCount"
        />
        <AppEmptyState
          role="alert"
          icon="i-ph-wifi-slash"
          :title="post ? 'Die Kommentare konnten nicht geladen werden' : 'Der Beitrag konnte nicht geladen werden'"
          description="Prüfe deine Verbindung und versuche es noch einmal."
        >
          <UButton
            label="Erneut versuchen"
            class="h-11 px-4 text-base font-bold"
            @click="refresh()"
          />
        </AppEmptyState>
      </template>
    </div>
  </div>
</template>
