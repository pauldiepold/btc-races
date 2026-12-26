<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailRow from './components/EmailRow.vue'
import EmailDisciplines from './components/EmailDisciplines.vue'
import type { DisciplineItem } from '~~/shared/utils/ladv/ladv-diff'

const { actorName } = defineProps<{
  actorName: string
  disciplines?: DisciplineItem[]
  eventName: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink: string
}>()

const intro = `Liebe Coaches, ${actorName} hat sich abgemeldet, steht aber noch in LADV.`
</script>

<template>
  <EmailLayout
    image="todo"
    title="Bitte bei LADV abmelden"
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
      {{ actorName }}
    </EmailRow>
    <EmailDisciplines
      label="In LADV"
      :items="disciplines"
    />
  </EmailLayout>
</template>
