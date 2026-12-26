<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailDisciplines from './components/EmailDisciplines.vue'
import { emailGreeting } from '~~/shared/utils/notification/email-texts'
import type { DisciplineStatusItem } from '~~/shared/utils/ladv/ladv-diff'

const { firstName } = defineProps<{
  firstName?: string
  disciplines?: DisciplineStatusItem[]
  eventName?: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink?: string
}>()

const intro = `${emailGreeting(firstName)} hier sind die Infos zu deinem Wettkampf.`
</script>

<template>
  <EmailLayout
    image="termin"
    title="Bald geht’s los"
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
  </EmailLayout>
</template>
