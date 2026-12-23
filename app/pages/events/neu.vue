<script setup lang="ts">
import { createEventBody, emptyEventForm, eventFormTexts, eventFormType } from '~~/shared/utils/event-form'

// Am unteren Rand sitzt der Hauptbutton.
definePageMeta({ title: 'Event erstellen', layout: 'subpage', mobileNav: false })

const route = useRoute()
const toast = useToast()
const { user } = useUserSession()
const back = useBackLink({ to: '/', label: 'Events' })

// Beim Verlassen der Seite wechselt die Adresse vor dem Inhalt, die Art bleibt deshalb stehen.
const type = eventFormType(route.query.type)
const texts = eventFormTexts(type)
useHead({ title: `${texts.createTitle} | Berlin Track Club` })

const canSetPriority = computed(() => user.value?.role === 'admin' || user.value?.role === 'superuser')

const values = reactive(emptyEventForm())

let left = false
onBeforeUnmount(() => {
  left = true
})

async function create(): Promise<boolean> {
  let id: string
  try {
    ({ id } = await $fetch<{ id: string }>('/api/events', {
      method: 'POST',
      body: createEventBody(values, type, { canSetPriority: canSetPriority.value }),
    }))
  }
  catch (err: unknown) {
    toast.add({
      title: 'Event nicht erstellt',
      description: fetchErrorMessage(err, 'Prüfe deine Verbindung und versuche es noch einmal.'),
      color: 'error',
    })
    return false
  }
  refreshEventLists()
  // Wer die Seite während des Sendens verlassen hat, bleibt, wo er ist.
  if (left) toast.add({ title: texts.createdTitle, color: 'success' })
  // Ersetzen: Zurück führt vom neuen Event zur Liste, nicht ins Formular.
  else await navigateTo(`/${id}`, { replace: true })
  return true
}
</script>

<template>
  <div>
    <AppTopBar
      :title="texts.createTitle"
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />
    <EventForm
      :values="values"
      :type="type"
      :can-set-priority="canSetPriority"
      :submit="create"
    >
      <template #notice>
        <EventNotifyHint label="Mitglieder werden benachrichtigt." />
      </template>
    </EventForm>
  </div>
</template>
