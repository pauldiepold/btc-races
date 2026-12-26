<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailRow from './components/EmailRow.vue'
import EmailDisciplines from './components/EmailDisciplines.vue'
import { coachActionSentence, coachActionTitle, type CoachAction } from '~~/shared/utils/notification/coach-action'
import { emailGreeting } from '~~/shared/utils/notification/email-texts'
import type { DisciplineItem } from '~~/shared/utils/ladv/ladv-diff'

const { firstName, adminName, coachAction } = defineProps<{
  firstName?: string
  adminName: string
  coachAction: CoachAction
  disciplines?: DisciplineItem[]
  registrationDeadline?: string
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
    :image="coachAction === 'registered' ? 'haken' : 'aenderung'"
    :title="coachActionTitle(coachAction)"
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
    <EmailDisciplines :items="disciplines" />
    <EmailRow
      v-if="registrationDeadline"
      label="Meldeschluss"
    >
      {{ registrationDeadline }}
    </EmailRow>
  </EmailLayout>
</template>
