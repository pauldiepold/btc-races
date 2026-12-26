<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import { emailGreeting } from '~~/shared/utils/notification/email-texts'
import { getEventTypeLabel, type EventType } from '~~/shared/utils/registration/registration'

const { firstName, adminName } = defineProps<{
  firstName?: string
  adminName?: string
  eventType?: EventType
  eventName?: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink?: string
}>()

const intro = `${emailGreeting(firstName)} ${adminName ?? 'Ein Coach'} hat die Absage zurückgenommen.`
</script>

<template>
  <EmailLayout
    image="haken"
    :title="`${getEventTypeLabel(eventType ?? 'competition')} findet doch statt`"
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
    />
  </EmailLayout>
</template>
