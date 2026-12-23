<script setup lang="ts">
import { isSamePath } from '~~/shared/utils/back-link'
import type { ThreadFormValues } from '~~/shared/utils/thread-form'
import { threadMenuItems } from '~~/shared/utils/thread-menu'
import { threadPath } from '~~/shared/utils/thread-reference'

// Am unteren Rand sitzt der Hauptbutton.
definePageMeta({ title: 'Beitrag bearbeiten', layout: 'subpage', mobileNav: false })

useHead({ title: 'Beitrag bearbeiten | Berlin Track Club' })

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { user } = useUserSession()

const id = route.params.id as string
const postPath = threadPath({ id, event: null })
const back = useBackLink({ to: postPath, label: 'Zurück zum Beitrag' })

/** Zum Beitrag, ohne dass Zurück von dort wieder hierher führt. */
async function leaveForPost() {
  if (import.meta.client && isSamePath(window.history.state?.back, postPath)) router.back()
  else await navigateTo(postPath, { replace: true })
}

const { loaded, thread, error, refresh, reload, fromCache, applyEdit } = useThreadPost(id, { lazy: false })
await loaded

/** Gespeicherter Stand. `null`, solange der Beitrag fehlt. */
const saved = computed(() => thread.value && { title: thread.value.title ?? '', body: thread.value.body ?? '' })

const values = reactive<ThreadFormValues>({ roomSlug: null, title: '', body: '' })

// Aus dem Speicher kann der Stand alt sein. Wer noch nichts geändert hat, bekommt den neuen.
watch(saved, (current, previous) => {
  if (!current) return
  values.roomSlug = thread.value!.roomSlug
  if (values.title === (previous?.title ?? '') && values.body === (previous?.body ?? '')) Object.assign(values, current)
}, { immediate: true })

/** Darf man hier nicht bearbeiten, zeigt die Beitragsseite, was los ist (gelöscht, unbekannt). */
const blocked = computed(() => thread.value
  ? !threadMenuItems(thread.value, user.value).includes('edit')
  // 400: keine Zahl in der Adresse
  : [400, 404].includes(error.value?.statusCode ?? 0))

if (blocked.value) await leaveForPost()
watch(blocked, value => value && leaveForPost())

onMounted(() => {
  if (fromCache) reload()
})

// Nach einem Ladefehler ist am unteren Rand Platz für die Navigation.
onMounted(() => {
  watch(saved, (current) => {
    route.meta.mobileNav = !current
  }, { immediate: true })
})

let left = false
onBeforeUnmount(() => {
  left = true
})

async function save(): Promise<boolean> {
  const content = { title: values.title.trim(), body: values.body.trim() }
  try {
    await $fetch(`/api/threads/${id}`, { method: 'PATCH', body: content })
  }
  catch (err: unknown) {
    toast.add({
      title: 'Änderungen nicht gespeichert',
      description: fetchErrorMessage(err, 'Prüfe deine Verbindung und versuche es noch einmal.'),
      color: 'error',
    })
    return false
  }
  applyEdit(content)
  // Wer die Seite während des Sendens verlassen hat, bleibt, wo er ist.
  if (left) toast.add({ title: 'Änderungen gespeichert', color: 'success' })
  else await leaveForPost()
  return true
}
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
      :submit="save"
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
