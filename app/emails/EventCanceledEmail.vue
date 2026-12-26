<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailRow from './components/EmailRow.vue'
import { emailGreeting, eventTypeObject } from '~~/shared/utils/notification/email-texts'
import { getEventTypeLabel, type EventType } from '~~/shared/utils/registration/registration'

const { firstName, adminName, eventType } = defineProps<{
  firstName?: string
  adminName?: string
  eventType?: EventType
  reason?: string
  eventName?: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink?: string
}>()

const type = eventType ?? 'competition'
// Ohne Person kommt die Absage aus dem LADV-Abgleich, dort gibt es nur Wettkämpfe.
const what = adminName ? `${adminName} hat ${eventTypeObject(type, 'definite')} abgesagt.` : 'laut LADV wurde der Wettkampf abgesagt.'
const intro = `${emailGreeting(firstName)} ${what}`
</script>

<template>
  <EmailLayout
    image="absage"
    :title="`${getEventTypeLabel(type)} abgesagt`"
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
      :event-address="eventAddress"
      :event-maps-url="eventMapsUrl"
      canceled
    />
    <EmailRow
      v-if="reason"
      label="Grund"
    >
      <span style="font-weight: 400">{{ reason }}</span>
    </EmailRow>
  </EmailLayout>
</template>
