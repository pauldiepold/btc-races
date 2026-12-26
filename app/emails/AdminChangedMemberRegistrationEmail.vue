<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import { emailGreeting } from '~~/shared/utils/notification/email-texts'

const { firstName, adminName } = defineProps<{
  firstName?: string
  adminName?: string
  eventName?: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink?: string
}>()

const intro = `${emailGreeting(firstName)} ${adminName ?? 'Ein Coach'} hat deine Anmeldung geändert. Schau bitte kurz drüber.`
</script>

<template>
  <EmailLayout
    image="aenderung"
    title="Anmeldung geändert"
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
