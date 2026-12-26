<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import EmailEvent from './components/EmailEvent.vue'
import EmailPeople from './components/EmailPeople.vue'
import type { LadvPerson } from '~~/shared/utils/ladv/ladv-todos'
import { dailyLadvTodosTexts, laterLadvTodosText } from '~~/shared/utils/notification/daily-ladv-todos'
import { COLOR, FONT, FONT_DISPLAY } from './components/styles'

interface EventWithTodos {
  eventName: string
  eventDate?: string
  eventStart?: string
  eventLocation?: string
  registrationDeadline: string
  eventLink: string
  people: LadvPerson[]
}

const { firstName, nextDeadline, near, expired, laterCount } = defineProps<{
  firstName?: string
  nextDeadline: string
  /** Mindestens eines */
  near: EventWithTodos[]
  expired: EventWithTodos[]
  /** Todos mit späterer oder ohne Frist */
  laterCount: number
  ladvTodosLink: string
}>()

const { title, intro } = dailyLadvTodosTexts({ nextDeadline, near }, firstName)
const later = laterLadvTodosText(laterCount)

const sections = [
  { heading: '', events: near },
  { heading: 'Meldeschluss abgelaufen', events: expired },
].filter(({ events }) => events.length > 0)

const styles = {
  heading: {
    margin: '8px 0 18px',
    paddingTop: '20px',
    borderTop: `2px solid ${COLOR.open}`,
    color: COLOR.open,
    fontFamily: FONT_DISPLAY,
    fontSize: '17px',
    lineHeight: '22px',
    fontWeight: '700' as const,
  },
  event: { paddingBottom: '20px' },
  later: { paddingTop: '16px', borderTop: `1px solid ${COLOR.line}`, color: COLOR.muted, fontFamily: FONT, fontSize: '15px', lineHeight: '22px' },
}
</script>

<template>
  <EmailLayout
    image="todo"
    :title="title"
    :intro="intro"
    button-text="LADV-Todos ansehen"
    :button-href="ladvTodosLink"
  >
    <template
      v-for="{ heading, events } in sections"
      :key="heading"
    >
      <h2
        v-if="heading"
        :style="styles.heading"
      >
        {{ heading }}
      </h2>
      <div
        v-for="event in events"
        :key="event.eventLink"
        :style="styles.event"
      >
        <EmailEvent
          :event-name="event.eventName"
          :event-date="event.eventDate"
          :event-start="event.eventStart"
          :event-location="event.eventLocation"
          :href="event.eventLink"
          :note="`Meldeschluss: ${event.registrationDeadline}`"
        />
        <EmailPeople :people="event.people" />
      </div>
    </template>
    <div
      v-if="later"
      :style="styles.later"
    >
      {{ later }}
    </div>
  </EmailLayout>
</template>
