<script setup lang="ts">
import type { Thread, CommentWithAuthor } from '~~/shared/types/threads'
import { roomTitle } from '~~/shared/utils/rooms'

definePageMeta({ title: 'Beitrag' })

const route = useRoute()
const back = useBackLink({ to: '/beitraege', label: 'Beiträge' })
const toast = useToast()
const { user } = useUserSession()
const threadId = computed(() => route.params.id as string)

// ─── Daten ────────────────────────────────────────────────────────────────────
// Bewusst nur beim Mount und nach eigenem Senden geladen — kein Polling.
const { data: thread, error: threadError, refresh: refreshThread } = await useFetch<Thread>(
  () => `/api/threads/${threadId.value}`,
)

const { data: comments, refresh: refreshComments } = await useFetch<CommentWithAuthor[]>(
  () => `/api/threads/${threadId.value}/comments`,
  { default: () => [] },
)

// Live-Aktualisierung per Polling — mergt neue Kommentare ein, ohne ans Ende zu
// scrollen (Auto-Scroll bleibt Mount und eigenem Senden vorbehalten).
// Gelöschter Beitrag zeigt nur den Tombstone → kein Polling.
usePolledComments(() => (thread.value?.deletedAt ? null : threadId.value), comments)

useHead({ title: () => `${thread.value?.title ?? 'Beitrag'} | Berlin Track Club` })

// ─── Auto-Scroll ──────────────────────────────────────────────────────────────
// Beim Öffnen und nach eigenem Senden ans Ende — nicht bei sonstigen Updates.
function scrollToEnd(behavior: ScrollBehavior = 'auto') {
  if (import.meta.client) {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior })
  }
}

onMounted(async () => {
  await nextTick()
  scrollToEnd()
})

// ─── Berechtigungen (Client-Mirror zu server/threads/rules.ts) ────────────────
// Server bleibt SSOT; das hier blendet nur Aktionen aus, die der Server eh
// ablehnen würde. Kommentar-Rechte stecken in useThreadComments.
const isAdmin = computed(() =>
  user.value?.role === 'admin' || user.value?.role === 'superuser',
)

const canEditThread = computed(() => {
  const t = thread.value
  if (!t || t.eventId !== null || t.deletedAt) return false
  return t.createdBy === user.value?.id || isAdmin.value
})

const canDeleteThread = computed(() => canEditThread.value)

// ─── Kommentare ───────────────────────────────────────────────────────────────
const tc = useThreadComments({ threadId, thread, comments, refresh: refreshComments })

// Nach eigenem Senden ans Ende scrollen (nicht bei Polling-Updates).
async function onSend(body: string): Promise<boolean> {
  const ok = await tc.sendComment(body)
  if (ok) {
    await nextTick()
    scrollToEnd('smooth')
  }
  return ok
}

// ─── Beitrag editieren / löschen ──────────────────────────────────────────────
const editingThread = ref(false)
const threadEditTitle = ref('')
const threadEditBody = ref('')
const savingThread = ref(false)

function startEditThread() {
  if (!thread.value) return
  threadEditTitle.value = thread.value.title ?? ''
  threadEditBody.value = thread.value.body ?? ''
  editingThread.value = true
}

function cancelEditThread() {
  editingThread.value = false
}

async function saveThreadEdit() {
  if (!thread.value) return
  const title = threadEditTitle.value.trim()
  const body = threadEditBody.value.trim()
  if (!title || !body) {
    toast.add({ title: 'Fehler', description: 'Titel und Text dürfen nicht leer sein.', color: 'error' })
    return
  }
  savingThread.value = true
  try {
    await $fetch(`/api/threads/${threadId.value}`, {
      method: 'PATCH',
      body: { title, body },
    })
    await refreshThread()
    editingThread.value = false
  }
  catch (e: unknown) {
    const msg = fetchErrorMessage(e)
    toast.add({ title: 'Fehler', description: msg, color: 'error' })
  }
  finally {
    savingThread.value = false
  }
}

async function deleteThreadAction() {
  if (!thread.value) return
  if (!confirm('Diesen Beitrag wirklich löschen? Die Kommentare bleiben erhalten.')) return
  try {
    await $fetch(`/api/threads/${threadId.value}`, { method: 'DELETE' })
    await navigateTo('/beitraege')
  }
  catch (e: unknown) {
    const msg = fetchErrorMessage(e)
    toast.add({ title: 'Fehler', description: msg, color: 'error' })
  }
}
</script>

<template>
  <UContainer class="max-w-3xl py-8 lg:py-10">
    <ULink
      :to="back.to.value"
      as="button"
      class="inline-flex items-center gap-1 text-sm text-muted hover:text-default mb-6"
      @click="back.goBack"
    >
      <UIcon
        name="i-ph-arrow-left"
        class="size-4"
      />
      {{ back.label.value }}
    </ULink>

    <div
      v-if="threadError || !thread"
      class="text-center py-16 text-muted"
    >
      <UIcon
        name="i-ph-warning-circle"
        class="size-10 mb-3 text-dimmed"
      />
      <p class="text-sm">
        Dieser Beitrag wurde nicht gefunden.
      </p>
    </div>

    <!-- Gelöschter Beitrag: Tombstone statt 404, Kommentare bleiben in der DB -->
    <div
      v-else-if="thread.deletedAt"
      class="text-center py-16 text-muted"
    >
      <UIcon
        name="i-ph-trash"
        class="size-10 mb-3 text-dimmed"
      />
      <p class="text-sm">
        Diese Diskussion wurde gelöscht.
      </p>
    </div>

    <template v-else>
      <!-- Eröffnung -->
      <article class="rounded-[--ui-radius] border border-default bg-elevated/40 p-5 mb-8">
        <div class="flex items-center gap-2 mb-2">
          <UBadge
            :label="roomTitle(thread.roomSlug)"
            color="neutral"
            variant="subtle"
            size="sm"
          />
          <span class="text-xs text-muted">
            {{ relativeTime(thread.createdAt) }}
          </span>
          <div class="ml-auto flex items-center gap-1">
            <ThreadsThreadOverrideMenu
              v-if="user && !thread.deletedAt"
              :thread-id="thread.id"
            />
            <template v-if="canEditThread && !editingThread">
              <UButton
                icon="i-ph-pencil-simple"
                size="xs"
                variant="ghost"
                color="neutral"
                aria-label="Beitrag editieren"
                @click="startEditThread"
              />
              <UButton
                v-if="canDeleteThread"
                icon="i-ph-trash"
                size="xs"
                variant="ghost"
                color="neutral"
                aria-label="Beitrag löschen"
                @click="deleteThreadAction"
              />
            </template>
          </div>
        </div>

        <template v-if="!editingThread">
          <h1 class="text-xl font-bold tracking-tight text-highlighted mb-3">
            {{ thread.title }}
          </h1>
          <ThreadsMarkdownBody
            :source="thread.body ?? ''"
            class="text-sm text-default"
          />
        </template>

        <div
          v-else
          class="space-y-3"
        >
          <UInput
            v-model="threadEditTitle"
            placeholder="Titel"
            size="md"
            class="w-full"
          />
          <UTextarea
            v-model="threadEditBody"
            :rows="4"
            autoresize
            :maxrows="14"
            placeholder="Markdown-Text …"
            class="w-full"
          />
          <div class="flex justify-end gap-2">
            <UButton
              label="Abbrechen"
              color="neutral"
              variant="ghost"
              :disabled="savingThread"
              @click="cancelEditThread"
            />
            <UButton
              label="Speichern"
              color="primary"
              :loading="savingThread"
              @click="saveThreadEdit"
            />
          </div>
        </div>
      </article>

      <!-- Wichtig-Block: angeheftete Kommentare oben, zusätzlich zur chronologischen Position -->
      <ThreadsPinnedComments
        :comments="tc.pinnedComments.value"
        class="mb-6"
      />

      <!-- Kommentare -->
      <ThreadsCommentList
        :comments="comments"
        :controller="tc"
      />

      <!-- Sticky Eingabe -->
      <ThreadsCommentComposer
        :submit="onSend"
        class="sticky bottom-[calc(1rem+env(safe-area-inset-bottom))] z-10 mt-6 shadow-lg"
      />
    </template>
  </UContainer>
</template>
