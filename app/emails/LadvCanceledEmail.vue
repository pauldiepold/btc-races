<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailDisciplines from './components/EmailDisciplines.vue'
import { emailGreeting } from '~~/shared/utils/email-texts'

const { firstName, adminName } = defineProps<{
  firstName?: string
  adminName?: string
  disciplines?: string[]
  eventName?: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventLink?: string
}>()

const intro = `${emailGreeting(firstName)} ${adminName ?? 'Ein Coach'} hat deine Meldung zurückgezogen. Fragen? Wende dich an das Trainer-Team.`
</script>

<template>
  <EmailLayout
    image="absage"
    title="LADV-Meldung zurückgezogen"
    :intro="intro"
    button-text="Event ansehen"
    :button-href="eventLink"
    quiet
  >
    <EmailEvent
      :event-name="eventName"
      :event-date="eventDate"
      :event-start="eventStart"
      :event-location="eventLocation"
    />
    <EmailDisciplines :items="disciplines" />
  </EmailLayout>
</template>
