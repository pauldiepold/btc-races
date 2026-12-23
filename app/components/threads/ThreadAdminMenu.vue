<script setup lang="ts">
import type { Thread } from '~~/shared/types/threads'
import { isSamePath } from '~~/shared/utils/back-link'
import { threadDeleteWarning, threadMenuItems, type ThreadMenuItem } from '~~/shared/utils/thread-menu'
import { editThreadPath, threadPath } from '~~/shared/utils/thread-reference'

/** „⋯“ in der Kopfleiste eines Beitrags mit dem Verwalten-Menü und der Rückfrage zum Löschen. */
const props = defineProps<{
  thread: Thread
  /** Ohne gelöschte. */
  commentCount: number
}>()

const toast = useToast()
const router = useRouter()
const { user } = useUserSession()
const { $sheetHistory } = useNuxtApp()

const items = computed(() => threadMenuItems(props.thread, user.value))
const has = (item: ThreadMenuItem) => items.value.includes(item)

const trigger = useTemplateRef('trigger')
const triggerElement = () => trigger.value?.$el as HTMLElement | undefined

const menuOpen = ref(false)

// ─── Löschen ──────────────────────────────────────────────────────────────────
const LIST_PATH = '/beitraege'

const deleteOpen = ref(false)
const deleting = ref(false)
const problem = ref('')

function openDelete() {
  problem.value = ''
  menuOpen.value = false
  deleteOpen.value = true
}

/** Zurück darf nicht wieder zum gelöschten Beitrag führen. */
async function leaveForList() {
  if (isSamePath(window.history.state?.back, LIST_PATH)) $sheetHistory.leavePage()
  else await navigateTo(LIST_PATH, { replace: true })
}

// Bei Erfolg bleibt die Rückfrage samt Ladezustand stehen, bis die Liste da ist.
async function confirmDelete() {
  if (deleting.value) return
  deleting.value = true
  problem.value = ''
  const { id } = props.thread
  try {
    await $fetch(`/api/threads/${id}`, { method: 'DELETE' })
  }
  catch (err: unknown) {
    const message = fetchErrorMessage(err, 'Der Beitrag wurde nicht gelöscht. Prüfe deine Verbindung und versuche es noch einmal.')
    if (deleteOpen.value) problem.value = message
    else toast.add({ title: 'Beitrag nicht gelöscht', description: message, color: 'error' })
    deleting.value = false
    return
  }
  removeFromThreadList(id)
  toast.add({ title: 'Beitrag gelöscht', color: 'success' })
  // Die Rückfrage lässt sich schließen, während das Löschen läuft. Wer schon woanders ist, bleibt dort.
  if (isSamePath(router.currentRoute.value.path, threadPath({ id, event: null }))) await leaveForList()
}
</script>

<template>
  <AppTopBarButton
    v-if="items.length"
    ref="trigger"
    icon="i-ph-dots-three"
    label="Verwalten"
    aria-haspopup="dialog"
    @click="menuOpen = true"
  />

  <AppSheet
    v-model:open="menuOpen"
    title="Beitrag verwalten"
  >
    <!-- Zeilen über die volle Breite, der Innenabstand des Sheets gilt hier nicht -->
    <div class="-mx-4 divide-y divide-default border-t border-default">
      <AppListRow
        v-if="has('edit')"
        class="min-h-14"
        icon="i-ph-pencil-simple"
        title="Beitrag bearbeiten"
        :to="editThreadPath(thread.id)"
        @click="menuOpen = false"
      />
      <AppListRow
        v-if="has('delete')"
        class="min-h-14"
        icon="i-ph-trash"
        title="Beitrag löschen"
        destructive
        @click="openDelete"
      />
    </div>
  </AppSheet>

  <AppConfirm
    v-model:open="deleteOpen"
    title="Beitrag löschen?"
    :description="threadDeleteWarning(commentCount)"
    confirm-label="Beitrag löschen"
    cancel-label="Nicht löschen"
    destructive
    :loading="deleting"
    :return-focus="triggerElement"
    @confirm="confirmDelete"
  >
    <template
      v-if="problem"
      #default
    >
      <p
        role="alert"
        class="mt-2 text-sm font-medium text-(--status-negative)"
      >
        {{ problem }}
      </p>
    </template>
  </AppConfirm>
</template>
