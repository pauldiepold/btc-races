<script setup lang="ts">
import { can } from '~~/shared/utils/member/permissions'
import type { EventDetail } from '~~/shared/types/events'
import { isSamePath } from '~~/shared/utils/back-link'
import { eventFormTexts, eventFormValues, eventPatch, notifiedCount, notifiedLabel } from '~~/shared/utils/event/event-form'
import { eventMenuItems } from '~~/shared/utils/event/event-menu'
import { isEventDetail } from '~~/shared/utils/event/events'
import { isEventLinkPreview } from '~~/shared/utils/event/link-preview'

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
  else {
    markLeavingPage()
    await navigateTo(path, { replace: true })
  }
}

const preview = useEventListPreview(id)
const { loaded, event: loadedEvent, status, error, refresh, reload, fromCache, applyEdit } = useEventDetail(id, { lazy: true })
await loaded

// Bei unbekannten Events geht es zurück zur Eventliste.
const loadFailed = computed(() => status.value === 'error' && error.value?.statusCode !== 404)

/** Ob man das Event bearbeiten darf. Ist die Session abgelaufen, kommt es ohne Ersteller an. */
function canEdit(event: NonNullable<typeof loadedEvent.value>): event is EventDetail {
  return isEventDetail(event) && eventMenuItems(event, user.value).includes('edit')
}

/** Gespeicherter Stand, von dem das Formular ausgeht. `null`, solange er fehlt oder man ihn nicht ändern darf. */
const event = shallowRef<EventDetail | null>(null)
let isSaved = false

watch(loadedEvent, (current) => {
  // Nach dem Speichern bleibt alles stehen, bis die nächste Seite da ist.
  if (isSaved) return
  event.value = current && canEdit(current) ? current : null
}, { immediate: true })

const { values, notice, isSending, discard, send } = useEventDraft(
  computed(() => event.value && eventFormValues(event.value)),
  { eventId: id },
)

const type = computed(() => loadedEvent.value?.type ?? preview?.type)
const title = computed(() => type.value ? eventFormTexts(type.value).editTitle : 'Event bearbeiten')
useHead({ title: () => `${title.value} | Berlin Track Club` })

onMounted(() => {
  // Aus dem Speicher kann der Stand alt sein.
  if (fromCache) reload()

  // Erst im Browser: Eine Weiterleitung vom Server verlöre die Meldung.
  // Kommt nur die Link-Vorschau, fehlt die Session, und `lost-session.client.ts` führt zum Login.
  watch(() => !!loadedEvent.value && !isEventLinkPreview(loadedEvent.value) && !event.value, (blocked) => {
    if (!blocked) return
    toast.add({ title: 'Bearbeiten können es nur Coaches, der Vorstand und wer es erstellt hat.', color: 'error' })
    leaveForEvent()
  }, { immediate: true })

  // Nach einem Ladefehler ist am unteren Rand Platz für die Navigation.
  watch(loadFailed, (failed) => {
    route.meta.mobileNav = failed
  }, { immediate: true })
})

const canSetPriority = computed(() => can(user.value, 'events.set-priority'))
const canSuppress = computed(() => can(user.value, 'events.edit-silently'))

const count = computed(() => event.value ? notifiedCount(values, event.value, user.value?.id, today.value) : 0)
const notify = ref(true)
const notifyLabel = computed(() => notify.value ? notifiedLabel(count.value) : 'Niemand wird benachrichtigt.')

async function save() {
  const changes = eventPatch(values, event.value!, { canSetPriority: canSetPriority.value })
  const suppressNotification = canSuppress.value && count.value > 0 && !notify.value
  const saved = await send({
    request: async () => {
      await $fetch(`/api/events/${id}`, {
        method: 'PATCH',
        body: { ...changes, ...(suppressNotification && { suppressNotification }) },
      })
      isSaved = true
      applyEdit(changes)
      refreshEventLists()
    },
    leave: () => {
      toast.add({ title: 'Event gespeichert', color: 'success' })
      return leaveForEvent()
    },
    sentTitle: 'Event gespeichert',
    failedTitle: 'Änderungen nicht gespeichert',
  })
  // Vielleicht passt die Eingabe nicht mehr zu dem, was andere inzwischen geändert haben. Das zeigt dann das Formular.
  if (!saved) reload()
  return saved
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
      :draft="notice"
      :sending="isSending"
      :submit="save"
      @discard="discard"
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
