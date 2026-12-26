<script setup lang="ts">
import type { EventDetail } from '~~/shared/types/events'
import { CANCEL_REASON_MAX_LENGTH, cancelReasonAction } from '~~/shared/utils/event/cancel-reason'
import { editEventPath } from '~~/shared/utils/event/event-form'
import { eventMenuItems, type EventMenuItem } from '~~/shared/utils/event/event-menu'
import { detectLadvDiff, ladvMeldungLinks } from '~~/shared/utils/ladv/ladv'

/**
 * „⋯“ in der Kopfleiste mit dem Verwalten-Menü und allem, was daraus aufgeht:
 * Rückfragen zum Absagen und Löschen, Absage-Grund, „Person anmelden“.
 */
const props = defineProps<{
  event: EventDetail
  /** Lädt das Event neu; `false`, wenn das nicht ging. */
  reload: () => Promise<boolean>
}>()

const toast = useToast()
const { user } = useUserSession()

const items = computed(() => eventMenuItems(props.event, user.value))
const has = (item: EventMenuItem) => items.value.includes(item)

const trigger = useTemplateRef('trigger')
const triggerElement = () => trigger.value?.$el as HTMLElement | undefined

const menuOpen = ref(false)

/** Erfolgsmeldung nach dem Neuladen, mit Hinweis, falls das nicht ging. */
function toastSuccess(title: string, reloaded: boolean) {
  toast.add({ title, description: reloaded ? undefined : STALE_PAGE_HINT, color: 'success' })
}

// ─── Person anmelden ──────────────────────────────────────────────────────────
const registerOpen = ref(false)

function openRegister() {
  menuOpen.value = false
  registerOpen.value = true
}

// ─── LADV-Sync ────────────────────────────────────────────────────────────────
const syncing = ref(false)

const lastSync = computed(() => props.event.ladvLastSync
  ? `Zuletzt ${formatDateTime(props.event.ladvLastSync)} Uhr`
  : 'Noch nicht synchronisiert',
)

// Das Menü bleibt bis zum Ergebnis offen und geht dann zu: Erst so lässt sich
// der Hinweis mit „Bearbeiten“ antippen.
async function syncLadv() {
  if (syncing.value) return
  syncing.value = true
  try {
    await $fetch(`/api/events/${props.event.id}/sync`, { method: 'POST' })
    const reloaded = await props.reload()
    menuOpen.value = false
    toastSuccess('LADV-Daten aktualisiert', reloaded)
    // Auf altem Stand wäre der Abgleich falsch.
    if (reloaded) warnAboutDiff()
  }
  catch (err: unknown) {
    menuOpen.value = false
    const { status } = err as { status?: number }
    if (status === 502) {
      toast.add({ title: 'LADV nicht erreichbar', description: 'Bitte später erneut versuchen.', color: 'error' })
    }
    else if (status === 404) {
      toast.add({ title: 'Sync fehlgeschlagen', description: fetchErrorMessage(err), color: 'error' })
    }
    else {
      toast.add({ title: 'Sync fehlgeschlagen', color: 'error' })
    }
  }
  finally {
    syncing.value = false
  }
}

function warnAboutDiff() {
  if (!props.event.ladvData) return
  const diffCount = Object.keys(detectLadvDiff(props.event, props.event.ladvData)).length
  if (!diffCount) return
  toast.add({
    title: `${diffCount} Feld${diffCount > 1 ? 'er weichen' : ' weicht'} von LADV ab`,
    description: 'Im Bearbeitungsformular übernehmen',
    color: 'warning',
    actions: [{ label: 'Bearbeiten', onClick: () => { navigateTo(editEventPath(props.event.id)) } }],
  })
}

// ─── Absagen und Reaktivieren ─────────────────────────────────────────────────
const cancelOpen = ref(false)
const cancelling = ref(false)
const cancelReason = ref('')

function openCancel() {
  if (!cancelling.value) cancelReason.value = ''
  menuOpen.value = false
  cancelOpen.value = true
}

async function confirmCancel() {
  if (cancelling.value) return
  cancelling.value = true
  try {
    await $fetch(`/api/events/${props.event.id}/cancel`, {
      method: 'POST',
      body: { reason: cancelReason.value },
    })
    const reloaded = await props.reload()
    cancelOpen.value = false
    toastSuccess('Event abgesagt', reloaded)
  }
  catch {
    toast.add({ title: 'Fehler beim Absagen', color: 'error' })
  }
  finally {
    cancelling.value = false
  }
}

const reasonOpen = ref(false)

function openReason() {
  menuOpen.value = false
  reasonOpen.value = true
}

const uncancelling = ref(false)

async function uncancel() {
  menuOpen.value = false
  if (uncancelling.value) return
  uncancelling.value = true
  try {
    await $fetch(`/api/events/${props.event.id}/uncancel`, { method: 'POST' })
    toastSuccess('Absage rückgängig gemacht', await props.reload())
  }
  catch {
    toast.add({ title: 'Fehler beim Reaktivieren', color: 'error' })
  }
  finally {
    uncancelling.value = false
  }
}

// ─── Endgültig löschen ────────────────────────────────────────────────────────
const deleteOpen = ref(false)
const deleting = ref(false)
/** `null`, solange die Zahl nicht bekannt ist: Dann nennt die Rückfrage keine. */
const commentCount = ref<number | null>(null)

async function loadCommentCount() {
  commentCount.value = null
  try {
    const { id } = await $fetch<{ id: number }>(`/api/events/${props.event.id}/thread`)
    const comments = await $fetch<{ deletedAt: string | null }[]>(`/api/threads/${id}/comments`)
    commentCount.value = comments.filter(c => !c.deletedAt).length
  }
  catch {
    // Bleibt unbekannt.
  }
}

const deleteWarning = computed(() => {
  const registrations = props.event.registrations.length
  const comments = commentCount.value
  const affected = [
    `${registrations} ${registrations === 1 ? 'Anmeldung' : 'Anmeldungen'}`,
    comments === null ? 'allen Kommentaren' : `${comments} ${comments === 1 ? 'Kommentar' : 'Kommentaren'}`,
  ].join(' und ')
  const alternative = props.event.cancelledAt ? '' : ' Soll es nur ausfallen, sage es stattdessen ab.'
  return `„${props.event.name}“ wird mit ${affected} endgültig gelöscht.${alternative}`
})

function openDelete() {
  menuOpen.value = false
  deleteOpen.value = true
  loadCommentCount()
}

// Bei Erfolg bleibt die Rückfrage samt Ladezustand stehen, bis die Eventliste da ist.
// `replace`: Zurück führt nicht auf das gelöschte Event.
async function confirmDelete() {
  if (deleting.value) return
  deleting.value = true
  try {
    await $fetch(`/api/events/${props.event.id}`, { method: 'DELETE' })
    refreshEventLists()
    toast.add({ title: 'Event gelöscht', color: 'success' })
    await navigateTo('/', { replace: true })
  }
  catch {
    toast.add({ title: 'Fehler beim Löschen', color: 'error' })
    deleting.value = false
  }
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
    title="Event verwalten"
  >
    <!-- Zeilen über die volle Breite, der Innenabstand des Sheets gilt hier nicht -->
    <div class="-mx-4 divide-y divide-accented border-t border-accented">
      <AppListRow
        v-if="has('register-member')"
        class="min-h-14"
        icon="i-ph-user-plus"
        title="Person anmelden"
        @click="openRegister"
      />
      <AppListRow
        v-if="has('edit')"
        class="min-h-14"
        icon="i-ph-pencil-simple"
        title="Event bearbeiten"
        :to="editEventPath(event.id)"
        @click="menuOpen = false"
      />
      <AppListRow
        v-if="has('ladv-entry')"
        class="min-h-14"
        icon="i-ph-clipboard-text"
        title="LADV-Meldung"
        :to="ladvMeldungLinks(event.ladvId!).entry"
        external
        @click="menuOpen = false"
      />
      <AppListRow
        v-if="has('ladv-meldeliste')"
        class="min-h-14"
        icon="i-ph-list-checks"
        title="LADV-Meldeliste"
        :to="ladvMeldungLinks(event.ladvId!).list"
        external
        @click="menuOpen = false"
      />
      <AppListRow
        v-if="has('ladv-sync')"
        class="min-h-14"
        icon="i-ph-arrows-clockwise"
        title="LADV-Sync starten"
        :description="lastSync"
        :chevron="false"
        :loading="syncing"
        @click="syncLadv"
      />
      <AppListRow
        v-if="has('cancel')"
        class="min-h-14"
        icon="i-ph-calendar-x"
        title="Event absagen"
        destructive
        @click="openCancel"
      />
      <AppListRow
        v-if="has('cancel-reason')"
        class="min-h-14"
        icon="i-ph-note-pencil"
        :title="cancelReasonAction(event.cancelReason)"
        @click="openReason"
      />
      <AppListRow
        v-if="has('uncancel')"
        class="min-h-14"
        icon="i-ph-arrow-u-up-left"
        title="Reaktivieren"
        :chevron="false"
        @click="uncancel"
      />
      <AppListRow
        v-if="has('delete')"
        class="min-h-14"
        icon="i-ph-trash"
        title="Event löschen"
        description="Nur für Superuser"
        destructive
        @click="openDelete"
      />
    </div>
  </AppSheet>

  <AppConfirm
    v-model:open="cancelOpen"
    title="Event absagen?"
    description="Anmelden ist danach nicht mehr möglich. Event, Anmeldungen und Kommentare bleiben sichtbar."
    confirm-label="Event absagen"
    cancel-label="Nicht absagen"
    destructive
    :loading="cancelling"
    :return-focus="triggerElement"
    @confirm="confirmCancel"
  >
    <label class="mt-3 block">
      <span class="mb-1.5 block font-semibold">
        Grund <span class="text-sm font-normal text-muted">für alle sichtbar, optional</span>
      </span>
      <UTextarea
        v-model="cancelReason"
        class="w-full"
        size="xl"
        :rows="3"
        :maxlength="CANCEL_REASON_MAX_LENGTH"
        autoresize
      />
    </label>
  </AppConfirm>

  <!-- Ohne `v-if`: Lädt das Event neu und ist nicht mehr abgesagt, bleibt die Eingabe stehen. -->
  <EventCancelReasonSheet
    v-model:open="reasonOpen"
    :event="event"
    :reload="reload"
    :return-focus="triggerElement"
  />

  <AppConfirm
    v-model:open="deleteOpen"
    title="Event löschen?"
    :description="deleteWarning"
    confirm-label="Endgültig löschen"
    cancel-label="Nicht löschen"
    destructive
    :loading="deleting"
    :return-focus="triggerElement"
    @confirm="confirmDelete"
  />

  <RegistrationMemberSheet
    v-if="has('register-member')"
    v-model:open="registerOpen"
    :event="event"
    :reload="reload"
    :return-focus="triggerElement"
  />
</template>
