<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import { coachActionSentence, coachActionTitle, type CoachAction } from '~~/shared/utils/notification/coach-action'
import { emailGreeting } from '~~/shared/utils/notification/email-texts'

const { firstName, adminName, coachAction } = defineProps<{
  firstName?: string
  adminName: string
  coachAction: CoachAction
  eventName: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink: string
}>()

const intro = `${emailGreeting(firstName)} ${coachActionSentence(coachAction, adminName)}`
</script>

<template>
  <EmailLayout
    image="aenderung"
    :title="coachActionTitle(coachAction)"
    :intro="intro"
    button-text="Anmeldung ansehen"
    :button-href="eventLink"
  >
    <EmailEvent
      :event-name="eventName"
      :event-date="eventDate"
      :event-start="eventStart"
      :event-location="eventLocation"
      :event-address="eventAddress"
      :event-maps-url="eventMapsUrl"
    />
  </EmailLayout>
</template>
