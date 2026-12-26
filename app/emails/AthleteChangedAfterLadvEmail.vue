<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailRow from './components/EmailRow.vue'
import EmailDisciplines from './components/EmailDisciplines.vue'
import type { DisciplineItem } from '~~/shared/utils/ladv/ladv-diff'

const { actorName } = defineProps<{
  actorName: string
  wishDisciplines: DisciplineItem[]
  ladvDisciplines: DisciplineItem[]
  eventName: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink: string
}>()

const intro = `Liebe Coaches, ${actorName} hat die Disziplinen nach der LADV-Meldung geändert.`
</script>

<template>
  <EmailLayout
    image="todo"
    title="LADV-Meldung prüfen"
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
      label="Gewünscht"
      :items="wishDisciplines"
    />
    <EmailDisciplines
      label="In LADV"
      :items="ladvDisciplines"
    />
  </EmailLayout>
</template>
