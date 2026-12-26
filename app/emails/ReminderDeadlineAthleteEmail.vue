<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailRow from './components/EmailRow.vue'
import EmailDisciplines from './components/EmailDisciplines.vue'
import { emailGreeting } from '~~/shared/utils/notification/email-texts'
import type { DisciplineStatusItem } from '~~/shared/utils/ladv/ladv-diff'

const { firstName, registrationDeadline } = defineProps<{
  firstName?: string
  disciplines?: DisciplineStatusItem[]
  registrationDeadline?: string
  eventName?: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink?: string
}>()

const intro = `${emailGreeting(firstName)} bis ${registrationDeadline} kannst du deine Anmeldung noch ändern.`
</script>

<template>
  <EmailLayout
    image="frist"
    title="Meldefrist endet bald"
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
    <EmailDisciplines :items="disciplines" />
    <EmailRow
      v-if="registrationDeadline"
      label="Meldefrist"
    >
      {{ registrationDeadline }}
    </EmailRow>
  </EmailLayout>
</template>
