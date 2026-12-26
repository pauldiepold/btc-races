<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailRow from './components/EmailRow.vue'
import { changedFieldsText, emailGreeting } from '~~/shared/utils/notification/email-texts'
import { getEventTypeLabel, type EventType } from '~~/shared/utils/registration/registration'
import { COLOR } from './components/styles'

type EventChangedField = 'date' | 'startTime' | 'location'

interface EventChange {
  field: EventChangedField
  before: string | null
  after: string | null
  label: string
}

const { firstName, adminName, changes = [] } = defineProps<{
  firstName?: string
  adminName?: string
  eventType?: EventType
  changes?: EventChange[]
  eventName?: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  eventAddress?: string
  eventMapsUrl?: string
  eventLink?: string
}>()

const what = adminName
  ? `${adminName} hat ${changedFieldsText(changes.map(change => change.field))} geändert.`
  : 'laut LADV gibt es Änderungen.'
const intro = `${emailGreeting(firstName)} ${what}`

const EMPTY_PLACEHOLDER = '—'

function formatStartTime(value: string): string {
  // Akzeptiert HH:MM oder HH:MM:SS und kürzt auf HH:MM.
  const match = value.match(/^(\d{2}:\d{2})/)
  return match ? match[1]! : value
}

function displayValue(field: EventChangedField, value: string | null): string {
  if (value === null || value === '') return EMPTY_PLACEHOLDER
  if (field === 'date') {
    // Kommt fertig formatiert an. Nur Aufträge von vor #386 enthalten noch das Kalenderdatum.
    if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return value
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return value
    return parsed.toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  }
  if (field === 'startTime') return formatStartTime(value)
  return value
}

const before = { color: COLOR.muted, fontWeight: '400' as const, textDecoration: 'line-through' }
</script>

<template>
  <EmailLayout
    image="aenderung"
    :title="`${getEventTypeLabel(eventType ?? 'competition')} geändert`"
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
      v-for="change in changes"
      :key="change.field"
      :label="change.label"
    >
      <span :style="before">{{ displayValue(change.field, change.before) }}</span>
      → {{ displayValue(change.field, change.after) }}
    </EmailRow>
  </EmailLayout>
</template>
