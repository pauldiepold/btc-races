<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailRow from './components/EmailRow.vue'
import { registeredCountText } from '~~/shared/utils/email-texts'

const { participants = [], registrationDeadline } = defineProps<{
  participants?: { name: string, disciplines?: string[] }[]
  registrationDeadline?: string
  eventName?: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventLink?: string
}>()

const intro = `Liebe Coaches, bis ${registrationDeadline} muss gemeldet sein. ${registeredCountText(participants.length)}`
</script>

<template>
  <EmailLayout
    image="frist"
    title="Meldefrist endet bald"
    :intro="intro"
    button-text="Event ansehen"
    :button-href="eventLink"
  >
    <EmailEvent
      :event-name="eventName"
      :event-date="eventDate"
      :event-start="eventStart"
      :event-location="eventLocation"
    />
    <EmailRow
      v-for="(person, index) in participants"
      :key="index"
      :label="person.name"
    >
      <div
        v-for="discipline in person.disciplines"
        :key="discipline"
      >
        {{ discipline }}
      </div>
    </EmailRow>
  </EmailLayout>
</template>
