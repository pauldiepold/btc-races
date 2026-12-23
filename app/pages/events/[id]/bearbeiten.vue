<script setup lang="ts">
import type { EventDetail } from '~~/shared/types/events'
import { isSamePath } from '~~/shared/utils/back-link'
import { emptyEventForm, eventFormTexts, eventFormValues, eventPatch, followEvent, notifiedCount, notifiedLabel } from '~~/shared/utils/event-form'
import { eventMenuItems } from '~~/shared/utils/event-menu'
import { isEventPublicDetail } from '~~/shared/utils/events'

// Am unteren Rand sitzt der Hauptbutton.
definePageMeta({ title: 'Event bearbeiten', layout: 'subpage', mobileNav: false })

const route = useRoute()
const router = useRouter()
const toast = useToast()
const today = useToday()
const { user } = useUserSession()

const id = route.params.id as string
const path = `/${id}`
const back = useBackLink({ to: path, label: 'Zurück zum Event' })

/** Zum Event, ohne dass Zurück von dort wieder hierher führt. */
async function leaveForEvent() {
  if (isSamePath(window.history.state?.back, path)) router.back()
  else await navigateTo(path, { replace: true })
}

const preview = useEventListPreview(id)
const { loaded, event: loadedEvent, status, error, refresh, reload, fromCache, applyEdit } = useEventDetail(id, { lazy: true })
await loaded

// Bei unbekannten Events geht es zurück zur Eventliste.
const loadFailed = computed(() => status.value === 'error' && error.value?.statusCode !== 404)

/** Ob man das Event bearbeiten darf. Ist die Session abgelaufen, kommt es ohne Ersteller an. */
function canEdit(event: NonNullable<typeof loadedEvent.value>): event is EventDetail {
  return !isEventPublicDetail(event) && eventMenuItems(event, user.value).includes('edit')
}

/** Gespeicherter Stand, von dem das Formular ausgeht. `null`, solange er fehlt oder man ihn nicht ändern darf. */
const event = shallowRef<EventDetail | null>(null)
const values = reactive(emptyEventForm())
let isSaved = false

watch(loadedEvent, (current) => {
  // Nach dem Speichern bleibt alles stehen, bis die nächste Seite da ist.
  if (isSaved) return
  const editable = current && canEdit(current) ? current : null
  if (editable) {
    const before = event.value ? eventFormValues(event.value) : emptyEventForm()
    Object.assign(values, followEvent(values, before, eventFormValues(editable)))
  }
  event.value = editable
}, { immediate: true })

const type = computed(() => loadedEvent.value?.type ?? preview?.type)
const title = computed(() => type.value ? eventFormTexts(type.value).editTitle : 'Event bearbeiten')
useHead({ title: () => `${title.value} | Berlin Track Club` })

onMounted(() => {
  // Aus dem Speicher kann der Stand alt sein.
  if (fromCache) reload()

  // Erst im Browser: Eine Weiterleitung vom Server verlöre die Meldung.
  watch(() => !!loadedEvent.value && !event.value, (blocked) => {
    if (!blocked) return
    toast.add({ title: 'Nur Admins oder wer das Event erstellt hat, können es bearbeiten.', color: 'error' })
    leaveForEvent()
  }, { immediate: true })

  // Nach einem Ladefehler ist am unteren Rand Platz für die Navigation.
  watch(loadFailed, (failed) => {
    route.meta.mobileNav = failed
  }, { immediate: true })
})

const canSetPriority = computed(() => user.value?.role === 'admin' || user.value?.role === 'superuser')
const canSuppress = computed(() => user.value?.role === 'superuser')

const count = computed(() => event.value ? notifiedCount(values, event.value, today.value) : 0)
const notify = ref(true)
const notifyLabel = computed(() => notify.value ? notifiedLabel(count.value) : 'Niemand wird benachrichtigt.')

let left = false
onBeforeUnmount(() => {
  left = true
})

async function save(): Promise<boolean> {
  const changes = eventPatch(values, event.value!, { canSetPriority: canSetPriority.value })
  const suppressNotification = canSuppress.value && count.value > 0 && !notify.value
  try {
    await $fetch(`/api/events/${id}`, {
      method: 'PATCH',
      body: { ...changes, ...(suppressNotification && { suppressNotification }) },
    })
  }
  catch (err: unknown) {
    toast.add({
      title: 'Änderungen nicht gespeichert',
      description: fetchErrorMessage(err, 'Prüfe deine Verbindung und versuche es noch einmal.'),
      color: 'error',
    })
    return false
  }
  isSaved = true
  applyEdit(changes)
  refreshEventLists()
  toast.add({ title: 'Event gespeichert', color: 'success' })
  // Wer die Seite während des Sendens verlassen hat, bleibt, wo er ist.
  if (!left) await leaveForEvent()
  return true
}
</script>

<template>
  <div>
    <AppTopBar
      :title="title"
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />
    <EventForm
      v-if="event"
      :values="values"
      :type="event.type"
      :event="event"
      :can-set-priority="canSetPriority"
      :submit="save"
    >
      <template
        v-if="count"
        #notice
      >
        <AppSwitchRow
          v-if="canSuppress"
          v-model="notify"
          label="Angemeldete benachrichtigen"
          class="-my-1"
        >
          <EventNotifyHint
            :label="notifyLabel"
            :highlight="notify"
            :muted="!notify"
          />
        </AppSwitchRow>
        <EventNotifyHint
          v-else
          :label="notifyLabel"
          highlight
        />
      </template>
    </EventForm>
    <AppEmptyState
      v-else-if="loadFailed"
      role="alert"
      icon="i-ph-wifi-slash"
      title="Event konnte nicht geladen werden"
      description="Prüfe deine Verbindung und versuche es noch einmal."
    >
      <UButton
        label="Erneut versuchen"
        class="h-11 px-4 text-base font-bold"
        @click="refresh()"
      />
    </AppEmptyState>
    <EventFormSkeleton
      v-else
      :type="type"
    />
  </div>
</template>
