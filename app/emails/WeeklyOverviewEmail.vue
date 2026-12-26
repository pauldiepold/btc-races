<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import { weeklyOverviewTexts } from '~~/shared/utils/notification/weekly-overview'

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

const { title, intro } = weeklyOverviewTexts(events.length, firstName)
</script>

<template>
  <EmailLayout
    image="neues-event"
    :title="title"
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
