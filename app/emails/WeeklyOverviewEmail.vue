<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import { emailGreeting } from '~~/shared/utils/notification/email-texts'

const { firstName, events } = defineProps<{
  firstName?: string
  /** Nur, was dieses Mitglied sehen möchte, mindestens eines */
  events: {
    eventName: string
    eventDate?: string
    eventStart?: string
    eventLocation?: string
    registrationDeadline?: string
    eventLink: string
  }[]
  eventsLink: string
}>()

const single = events.length === 1
const intro = `${emailGreeting(firstName)} ${single ? 'dieses Event ist' : 'diese Events sind'} neu dabei.`
</script>

<template>
  <EmailLayout
    image="neues-event"
    :title="single ? 'Neues Event' : 'Neue Events'"
    :intro="intro"
    button-text="Alle Events ansehen"
    :button-href="eventsLink"
  >
    <EmailEvent
      v-for="event in events"
      :key="event.eventLink"
      :event-name="event.eventName"
      :event-date="event.eventDate"
      :event-start="event.eventStart"
      :event-location="event.eventLocation"
      :href="event.eventLink"
      :note="event.registrationDeadline && `Meldeschluss: ${event.registrationDeadline}`"
    />
  </EmailLayout>
</template>
