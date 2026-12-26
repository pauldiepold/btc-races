<script setup lang="ts">
import { isSamePath } from '~~/shared/utils/back-link'
import { threadMenuItems } from '~~/shared/utils/threads/thread-menu'
import { postPath } from '~~/shared/utils/threads/thread-reference'

// Am unteren Rand sitzt der Hauptbutton.
definePageMeta({ title: 'Beitrag bearbeiten', layout: 'subpage', mobileNav: false })

useHead({ title: 'Beitrag bearbeiten | Berlin Track Club' })

const route = useRoute()
const router = useRouter()
const { user } = useUserSession()

const id = route.params.id as string
const path = postPath(id)
const back = useBackLink({ to: path, label: 'Zurück zum Beitrag' })

/** Zum Beitrag, ohne dass Zurück von dort wieder hierher führt. */
async function leaveForPost() {
  if (import.meta.client && isSamePath(window.history.state?.back, path)) router.back()
  else {
    if (import.meta.client) markLeavingPage()
    await navigateTo(path, { replace: true })
  }
}

const { loaded, thread, isMissing, refresh, reload, fromCache, applyEdit } = useThreadPost(id, { lazy: false })
await loaded

/** Gespeicherter Stand. `null`, solange der Beitrag fehlt. */
const saved = computed(() => thread.value && { title: thread.value.title ?? '', body: thread.value.body ?? '' })

/** Darf man hier nicht bearbeiten, zeigt die Beitragsseite, was los ist (gelöscht, unbekannt). */
const blocked = computed(() => thread.value
  ? !threadMenuItems(thread.value, user.value).includes('edit')
  : isMissing.value)

if (blocked.value) await leaveForPost()
watch(blocked, value => value && leaveForPost())

const start = computed(() => saved.value && !blocked.value ? { roomSlug: thread.value!.roomSlug, ...saved.value } : null)
const { values, notice, isSending, discard, send } = useThreadDraft(start, id)

// Aus dem Speicher kann der Stand alt sein.
onMounted(() => {
  if (fromCache) reload()
})

// Nach einem Ladefehler ist am unteren Rand Platz für die Navigation.
onMounted(() => {
  watch(saved, (current) => {
    route.meta.mobileNav = !current
  }, { immediate: true })
})

const savedPost = useSavedPost()

const save = () => send({
  request: async () => {
    const content = { title: values.title.trim(), body: values.body.trim() }
    await $fetch(`/api/threads/${id}`, { method: 'PATCH', body: content })
    applyEdit(content)
  },
  leave: () => {
    savedPost.value = true
    return leaveForPost()
  },
  sentTitle: 'Änderungen gespeichert',
  failedTitle: 'Änderungen nicht gespeichert',
})
</script>

<template>
  <div>
    <AppTopBar
      title="Beitrag bearbeiten"
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />
    <ThreadsThreadForm
      v-if="saved && !blocked"
      v-model:room-slug="values.roomSlug"
      v-model:title="values.title"
      v-model:body="values.body"
      :saved="saved"
      :draft="notice"
      :sending="isSending"
      :submit="save"
      @discard="discard"
    />
    <AppEmptyState
      v-else-if="!blocked"
      role="alert"
      icon="i-ph-wifi-slash"
      title="Der Beitrag konnte nicht geladen werden"
      description="Prüfe deine Verbindung und versuche es noch einmal."
    >
      <UButton
        label="Erneut versuchen"
        class="h-11 px-4 text-base font-bold"
        @click="refresh()"
      />
    </AppEmptyState>
  </div>
</template>
