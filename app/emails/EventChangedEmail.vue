<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailRow from './components/EmailRow.vue'
import { emailGreeting, eventChangedText } from '~~/shared/utils/notification/email-texts'
import { eventChangesTitle, eventChangeValue, type EventChange } from '~~/shared/utils/notification/event-changes'
import { getEventTypeLabel, type EventType } from '~~/shared/utils/registration/registration'
import { COLOR } from './components/styles'

const { firstName, adminName, eventType, changes } = defineProps<{
  firstName?: string
  adminName?: string
  eventType: EventType
  changes: (EventChange & { label: string })[]
  eventName: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink: string
}>()

const intro = `${emailGreeting(firstName)} ${eventChangedText(eventType, adminName, changes.map(({ field }) => field))}`

const title = eventChangesTitle(changes) ?? `${getEventTypeLabel(eventType)} geändert`
const rows = changes.map(({ field, label, before, after }) => ({
  field,
  label,
  before: eventChangeValue(field, before) ?? '—',
  after: eventChangeValue(field, after) ?? '—',
}))

const before = { color: COLOR.muted, fontWeight: '400' as const, textDecoration: 'line-through' }
</script>

<template>
  <EmailLayout
    image="aenderung"
    :title="title"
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
    <EmailRow
      v-for="change in rows"
      :key="change.field"
      :label="change.label"
    >
      <span :style="before">{{ change.before }}</span>
      → {{ change.after }}
    </EmailRow>
  </EmailLayout>
</template>
