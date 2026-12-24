<script setup lang="ts">
import type { EventDetail } from '~~/shared/types/events'
import { isSamePath } from '~~/shared/utils/back-link'
import { isEventPublicDetail } from '~~/shared/utils/events'
import { getComingStatus } from '~~/shared/utils/registration-ui'

// Login-pflichtig (kein `public`). Den Scroll-Stand setzt der Chat selbst: Er beginnt am Ende.
definePageMeta({ layout: 'subpage', mobileNav: false, scrollToTop: false })

const route = useRoute()
const id = route.params.id as string
const back = useBackLink({ to: `/${id}`, label: 'Zurück zum Event' })

/** Über den Eventnamen zum Event. Kam man von dort, geht es zurück: So bleibt die Scroll-Position. */
const router = useRouter()
function openEvent() {
  if (isSamePath(window.history.state?.back, `/${id}`)) router.back()
  else router.push(`/${id}`)
}

const { loaded: eventLoaded, event, reload: reloadEvent, refresh: refreshEvent } = useEventDetail(id)
const { loaded, thread, comments, commitments, refreshCommitments, commentCount, error, status, refresh, reload, fromCache } = useEventThread(id)
await Promise.all([eventLoaded, loaded])

// Bei 404 geht es zurück zur Eventliste.
const loadFailed = computed(() => !thread.value && !!error.value && error.value.statusCode !== 404)

const title = computed(() => commentCount.value ? `Kommentare (${commentCount.value})` : 'Kommentare')

usePolling(refreshCommitments)

// ─── Sheet „Anmeldungen“ ──────────────────────────────────────────────────────
const today = useToday()
const registrationsOpen = ref(false)
const eventDetail = computed(() => event.value && !isEventPublicDetail(event.value) ? event.value as EventDetail : null)

/** Lädt Event und Zusagen neu, damit Sheet und Zeile zusammenpassen. */
async function openRegistrations() {
  const updated = Promise.all([event.value ? reloadEvent() : refreshEvent(), refreshCommitments()])
  // Das Sheet wählt seinen Reiter beim Öffnen. Kennt der alte Stand noch keine Zusage, wäre es der falsche.
  const known = eventDetail.value
  if (!known?.registrations.some(r => r.status === getComingStatus(known.type))) await updated
  registrationsOpen.value = !!eventDetail.value
}

/** Nach einer Änderung aus dem Sheet heraus, wie auf der Event-Seite. */
async function reloadRegistrations(): Promise<boolean> {
  refreshEventLists()
  const reloaded = await reloadEvent()
  // Erst im nächsten Tick haben die Komponenten das neue Event als Prop.
  await nextTick()
  return reloaded
}

useHead({
  title: () => `${event.value ? `Kommentare: ${event.value.name}` : 'Kommentare'} | Berlin Track Club`,
})
</script>

<template>
  <div>
    <AppTopBar
      :title="title"
      :subtitle="event?.name"
      :subtitle-to="`/${id}`"
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
      @subtitle="openEvent"
    >
      <template #actions>
        <ThreadsThreadOverrideButton
          v-if="thread"
          :thread-id="thread.id"
        />
      </template>
    </AppTopBar>

    <div class="mx-auto w-full max-w-(--app-column-width)">
      <ThreadsThreadChat
        v-if="thread"
        v-model:comments="comments"
        :thread="thread"
        :commitments="commitments"
        :reload="reload"
        :stale="fromCache"
        start="end"
        class="min-h-[calc(100dvh-var(--app-top-bar-bottom))]"
        @select-commitments="openRegistrations"
      />
      <div
        v-else-if="loadFailed"
        class="px-4 py-10 text-center"
      >
        <p class="mb-4 text-muted">
          Die Kommentare konnten nicht geladen werden.
        </p>
        <UButton
          label="Erneut versuchen"
          color="neutral"
          variant="outline"
          class="h-11"
          :loading="status === 'pending'"
          @click="refresh()"
        />
      </div>
    </div>

    <RegistrationListSheet
      v-if="eventDetail"
      v-model:open="registrationsOpen"
      :event="eventDetail"
      :today="today"
      :reload="reloadRegistrations"
    />
  </div>
</template>
