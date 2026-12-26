<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailPeople from './components/EmailPeople.vue'
import type { LadvPerson } from '~~/shared/utils/ladv/ladv-todos'
import { urgentLadvTodoHeadline, urgentLadvTodoIntro, type UrgentLadvAction } from '~~/shared/utils/notification/urgent-ladv-todo'

const { firstName, action, person } = defineProps<{
  firstName?: string
  action: UrgentLadvAction
  person: LadvPerson
  registrationDeadline: string
  eventName: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink: string
}>()

const title = urgentLadvTodoHeadline({ action, person })
const intro = urgentLadvTodoIntro({ action, person }, firstName)
</script>

<template>
  <EmailLayout
    image="todo"
    :title="title"
    :intro="intro"
    button-text="Event ansehen"
    :button-href="eventLink"
  >
    <EmailEvent
      :event-name="eventName"
      :event-date="eventDate"
      :event-start="eventStart"
      :event-location="eventLocation"
      :event-address="eventAddress"
      :event-maps-url="eventMapsUrl"
      :note="`Meldeschluss: ${registrationDeadline}`"
    />
    <EmailPeople :people="[person]" />
  </EmailLayout>
</template>
