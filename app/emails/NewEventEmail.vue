<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailRow from './components/EmailRow.vue'
import { emailGreeting, eventTypeObject } from '~~/shared/utils/notification/email-texts'
import { getNewEventLabel, type EventType } from '~~/shared/utils/registration/registration'

const { firstName, adminName, eventType } = defineProps<{
  firstName?: string
  adminName?: string
  eventType?: EventType
  registrationDeadline?: string
  eventName?: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink?: string
}>()

const type = eventType ?? 'competition'
const intro = `${emailGreeting(firstName)} ${adminName ?? 'Ein Coach'} hat ${eventTypeObject(type, 'indefinite')} eingestellt. Bist du dabei?`
</script>

<template>
  <EmailLayout
    image="neues-event"
    :title="getNewEventLabel(type)"
    :intro="intro"
    button-text="Ansehen und anmelden"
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
    <EmailRow
      v-if="registrationDeadline"
      label="Meldefrist"
    >
      {{ registrationDeadline }}
    </EmailRow>
  </EmailLayout>
</template>
