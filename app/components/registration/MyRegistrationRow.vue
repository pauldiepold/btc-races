<script setup lang="ts">
import type { MyRegistration } from '~~/shared/types/events'
import { myRegistrationDetails } from '~~/shared/utils/registration/my-registrations'
import { isAttending } from '~~/shared/utils/registration/registration'

/** Eigene Anmeldung in der Liste, mit Disziplinen, LADV-Meldestatus und Meldeschluss. */
const props = defineProps<{
  registration: MyRegistration
  today: Date
  /** Trennlinie zur nächsten Zeile */
  divider: boolean
}>()

/** Wer hier steht, ist angemeldet. Nur Abweichungen bekommen ein Icon. */
const status = computed(() => {
  const { status } = props.registration
  return isAttending(status) ? null : status
})
const details = computed(() => myRegistrationDetails(props.registration, props.today))
</script>

<template>
  <EventRowBase
    :event="registration.event"
    :today="today"
    :status="status"
    :details="details"
    :divider="divider"
  />
</template>
