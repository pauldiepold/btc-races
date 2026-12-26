<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailPeople from './components/EmailPeople.vue'
import type { LadvPerson } from '~~/shared/utils/ladv/ladv-todos'
import { COLOR } from './components/styles'

const { open, reported, registrationDeadline } = defineProps<{
  /** Fehlt wie `reported` in älteren Aufträgen, die jemand erneut sendet. */
  open?: LadvPerson[]
  reported?: LadvPerson[]
  ladvTodosLink?: string
  registrationDeadline?: string
  eventName?: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink?: string
}>()

const openCount = open?.length ?? 0
const allReported = openCount === 0 && !!reported?.length
const nobody = open?.length === 0 && reported?.length === 0

const title = openCount > 0
  ? `Noch ${openCount} LADV-${openCount === 1 ? 'Todo' : 'Todos'} offen`
  : allReported ? 'Keine LADV-Todos offen' : 'Meldefrist endet bald'
const intro = `Liebe Coaches, die Meldefrist endet am ${registrationDeadline}.${nobody ? ' Bisher ist niemand angemeldet.' : ''} Möchtet ihr das Team noch mal erinnern?`
</script>

<template>
  <EmailLayout
    :image="allReported ? 'haken' : 'frist'"
    :title="title"
    :intro="intro"
    :button-text="openCount > 0 ? 'LADV-Todos ansehen' : 'Event ansehen'"
    :button-href="openCount > 0 ? ladvTodosLink : eventLink"
  >
    <EmailEvent
      :event-name="eventName"
      :event-date="eventDate"
      :event-start="eventStart"
      :event-location="eventLocation"
      :event-address="eventAddress"
      :event-maps-url="eventMapsUrl"
    />
    <EmailPeople
      title="Noch offen"
      :color="COLOR.open"
      :people="open ?? []"
    />
    <EmailPeople
      title="✓ Bei LADV gemeldet"
      :color="COLOR.done"
      :people="reported ?? []"
    />
  </EmailLayout>
</template>
