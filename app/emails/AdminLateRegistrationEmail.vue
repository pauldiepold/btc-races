<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailRow from './components/EmailRow.vue'
import EmailDisciplines from './components/EmailDisciplines.vue'
import type { DisciplineItem } from '~~/shared/utils/ladv/ladv-diff'

const { athleteName, action } = defineProps<{
  athleteName: string
  action: 'registered' | 'reactivated'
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

const intro = `Liebe Coaches, ${athleteName} hat sich kurz vor Meldeschluss ${action === 'reactivated' ? 'wieder ' : ''}angemeldet.`
</script>

<template>
  <EmailLayout
    image="todo"
    title="Bitte bei LADV nachmelden"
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
    <EmailRow label="Person">
      {{ athleteName }}
    </EmailRow>
    <EmailDisciplines :items="disciplines" />
    <EmailRow
      v-if="registrationDeadline"
      label="Meldefrist"
    >
      {{ registrationDeadline }}
    </EmailRow>
  </EmailLayout>
</template>
