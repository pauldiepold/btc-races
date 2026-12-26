<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailDisciplines from './components/EmailDisciplines.vue'
import { cancelInTimeText, emailGreeting, NOTHING_TO_DO_TEXT } from '~~/shared/utils/notification/email-texts'
import type { DisciplineItem } from '~~/shared/utils/ladv/ladv-diff'

const { firstName, registrationDeadline } = defineProps<{
  firstName?: string
  disciplines?: DisciplineItem[]
  registrationDeadline: string
  eventName: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink: string
}>()

const intro = `${emailGreeting(firstName)} du bist angemeldet. ${cancelInTimeText(registrationDeadline)}`
</script>

<template>
  <EmailLayout
    image="frist"
    title="Läufst du wirklich?"
    :intro="intro"
    button-text="Anmeldung prüfen"
    :button-href="eventLink"
    :button-note="NOTHING_TO_DO_TEXT"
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
