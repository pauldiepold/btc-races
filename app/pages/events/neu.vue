<script setup lang="ts">
import { can } from '~~/shared/utils/member/permissions'
import { createEventBody, emptyEventForm, eventFormTexts, eventFormType } from '~~/shared/utils/event/event-form'

// Am unteren Rand sitzt der Hauptbutton.
definePageMeta({ title: 'Event erstellen', layout: 'subpage', mobileNav: false })

const route = useRoute()
const { user } = useUserSession()
const back = useBackLink({ to: '/', label: 'Events' })

// Beim Verlassen der Seite wechselt die Adresse vor dem Inhalt, die Art bleibt deshalb stehen.
const type = eventFormType(route.query.type)
const texts = eventFormTexts(type)
useHead({ title: `${texts.createTitle} | Berlin Track Club` })

const canSetPriority = computed(() => can(user.value, 'events.set-priority'))

const { values, notice, isSending, discard, send } = useEventDraft(emptyEventForm(), { type })

const create = () => send({
  request: async () => {
    const created = await $fetch<{ id: string }>('/api/events', {
      method: 'POST',
      body: createEventBody(values, type, { canSetPriority: canSetPriority.value }),
    })
    refreshEventLists()
    return created
  },
  // Ersetzen: Zurück führt vom neuen Event zur Liste, nicht ins Formular.
  leave: async ({ id }) => navigateTo(`/${id}`, { replace: true }),
  sentTitle: texts.createdTitle,
  failedTitle: 'Event nicht erstellt',
})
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
      :draft="notice"
      :sending="isSending"
      :submit="create"
      @discard="discard"
    >
      <template #notice>
        <EventNotifyHint label="Mitglieder werden benachrichtigt." />
      </template>
    </EventForm>
  </div>
</template>
