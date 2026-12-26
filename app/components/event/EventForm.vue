<script setup lang="ts">
import type { EventDetail } from '~~/shared/types/events'
import { atNoon, shortDateLabel, weekdayLabel } from '~~/shared/utils/calendar-day'
import { berlinDay } from '~~/shared/utils/event/deadlines'
import { earliestLastDay, moveFirstDay, type EventDayInputs } from '~~/shared/utils/event/event-days'
import {
  completeLink,
  emptyEventForm,
  eventFormAction,
  eventFormTexts,
  eventFormValues,
  hasOwnLink,
  isDeadlineAfterEvent,
  switchMultiDay,
  type EventFormValues,
  type HiddenInput,
} from '~~/shared/utils/event/event-form'
import { moveStart, type EventTimes } from '~~/shared/utils/event/event-times'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import { detectLadvDiff } from '~~/shared/utils/ladv/ladv'
import type { EventType } from '~~/shared/utils/registration/registration'

/** Felder eines Events mit festem Hauptbutton. Laden, Senden und Weiterleiten macht die Seite. */
const props = defineProps<{
  type: EventType
  canSetPriority: boolean
  /** Gespeicherter Stand beim Bearbeiten. */
  event?: EventDetail
  /** Wiederhergestellter Entwurf. */
  draft?: { label: string } | null
  /** Die Eingaben sind unterwegs, auch von einem früheren Besuch der Seite: Alles ist gesperrt. */
  sending?: boolean
  /**
   * Speichert und führt weiter. `false`, wenn das nicht geklappt hat: Dann bleibt alles stehen,
   * und der Button ist wieder frei. Den Fehler meldet der Aufrufer.
   */
  submit: () => Promise<boolean>
}>()

const emit = defineEmits<{ discard: [] }>()

defineSlots<{
  /** Über dem Button: wer benachrichtigt wird. Bei offener Tastatur ausgeblendet. */
  notice?: () => unknown
}>()

const values = defineModel<EventFormValues>('values', { required: true })

const id = useId()
const fields = useTemplateRef<HTMLElement>('fields')
const today = useToday()

const texts = computed(() => eventFormTexts(props.type))
const isCompetition = computed(() => eventTypeCapabilities[props.type].hasCompetitionMetadata)
const action = computed(() => eventFormAction(
  values.value,
  props.type,
  today.value,
  props.event && { event: props.event, canSetPriority: props.canSetPriority },
))

/** Frühestes Datum in der Auswahl. Ein vergangenes Event behält seins. */
const minDate = computed(() => {
  const now = berlinDay(today.value)
  const saved = props.event?.date?.slice(0, 10)
  return saved && saved < now ? saved : now
})

const minEndDate = computed(() => earliestLastDay(values.value.date, props.event?.endDate ?? null, today.value))

const withWeekday = (label: string, date: string) => date ? `${label} · ${weekdayLabel(atNoon(date))}` : label

// Beim Tippen und Drehen kommen Zwischenwerte an. Ende und letzter Tag wandern deshalb von dem Stand
// aus mit, den die Angaben beim Betreten des Felds hatten.
let daysBefore: EventDayInputs | null = null
const firstDay = computed({
  get: () => values.value.date,
  set: date => Object.assign(values.value, moveFirstDay(daysBefore ?? values.value, date)),
})
function rememberDays() {
  daysBefore = { date: values.value.date, endDate: values.value.endDate }
}

let timesBefore: EventTimes | null = null
const startTime = computed({
  get: () => values.value.startTime,
  set: start => Object.assign(values.value, moveStart(timesBefore ?? values.value, start)),
})
function rememberTimes() {
  timesBefore = { startTime: values.value.startTime, endTime: values.value.endTime }
}

let hiddenInput: HiddenInput = {}
const multiDay = computed({
  get: () => values.value.multiDay,
  set: (isMultiDay) => {
    const saved = props.event ? eventFormValues(props.event) : emptyEventForm()
    const switched = switchMultiDay(values.value, isMultiDay, saved, hiddenInput)
    hiddenInput = switched.hidden
    Object.assign(values.value, switched.values)
  },
})

/** Wo die Eingaben gerade von LADV abweichen, der Wert aus LADV. */
const ladvDiff = computed(() => props.event?.ladvData ? detectLadvDiff(values.value, props.event.ladvData) : {})

/** Setzt Werte aus LADV ins Formular, gespeichert wird erst mit dem Hauptbutton. */
function applyLadv(changes: Partial<EventFormValues>) {
  focusForm()
  Object.assign(values.value, changes)
}

function completeLinkField() {
  values.value.announcementLink = completeLink(values.value.announcementLink) ?? values.value.announcementLink
}

const raceTypeOptions = [
  { value: 'track', label: eventRaceTypeLabels.track! },
  { value: 'road', label: eventRaceTypeLabels.road! },
  { value: 'trail', label: eventRaceTypeLabels.trail! },
  { value: null, label: 'Keine Angabe' },
] as const
const championshipOptions = [
  { value: 'bbm', label: eventChampionshipLabels.bbm! },
  { value: 'ndm', label: eventChampionshipLabels.ndm! },
  { value: 'dm', label: eventChampionshipLabels.dm! },
  { value: null, label: 'Keine' },
] as const
const priorityOptions = [
  { value: 'A', label: 'A' },
  { value: 'B', label: 'B' },
  { value: 'C', label: 'C' },
  { value: null, label: 'Keine Angabe' },
] as const

// Bei Erfolg bleibt der Button gesperrt, bis die nächste Seite da ist. Ein zweiter Tipp
// legte sonst noch ein Event an.
const submitting = ref(false)
const locked = computed(() => submitting.value || props.sending)

async function send() {
  if (locked.value || action.value.disabled) return
  submitting.value = true
  blurField()
  if (!await props.submit()) submitting.value = false
}

function discard() {
  focusForm()
  hiddenInput = {}
  emit('discard')
}

/** Der angetippte Button verschwindet. Der Fokus bleibt am Formular, ohne die Tastatur zu öffnen. */
function focusForm() {
  fields.value?.focus({ preventScroll: true })
}

/** Safari meldet sonst kein `focusout`, wenn das Feld mit der Seite verschwindet. */
function blurField() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}

const labelClass = 'mb-2 block text-sm font-semibold text-muted'
const inputUi = { base: 'h-12 px-3 text-base md:text-base ring-(--field-border)' }
</script>

<template>
  <AppFormPage>
    <div
      ref="fields"
      tabindex="-1"
      class="flex flex-col gap-5 outline-none"
    >
      <AppDraftNotice
        v-if="draft"
        :label="draft.label"
        :disabled="locked"
        @discard="discard"
      />

      <p
        v-if="event && !hasOwnLink(type)"
        class="text-sm text-muted"
      >
        Aus LADV importiert. Was du hier änderst, bleibt beim nächsten LADV-Sync erhalten.
      </p>

      <p
        v-if="!event && eventTypeCapabilities[type].requiresExternalRegistration"
        class="text-sm text-muted"
      >
        Alle melden sich selbst beim Veranstalter an, in der App steht nur, wer startet. Trag deshalb unten den Link zur Ausschreibung ein.
      </p>

      <div>
        <label
          :for="`${id}-name`"
          :class="labelClass"
        >Name</label>
        <UInput
          :id="`${id}-name`"
          v-model="values.name"
          :readonly="locked"
          :placeholder="texts.namePlaceholder"
          autocomplete="off"
          enterkeyhint="done"
          class="w-full"
          :ui="inputUi"
          @keydown.enter="blurField"
        />
        <EventLadvHint
          v-if="ladvDiff.name"
          field="Name"
          :value="ladvDiff.name"
          :disabled="locked"
          class="-mb-2"
          @apply="applyLadv({ name: ladvDiff.name })"
        />
      </div>

      <div>
        <div
          v-if="multiDay"
          class="grid grid-cols-2 gap-2"
        >
          <AppDateField
            v-model="firstDay"
            type="date"
            :label="withWeekday('Von', values.date)"
            placeholder="Wählen"
            :min="minDate"
            :disabled="locked"
            @focus="rememberDays"
            @blur="daysBefore = null"
          />
          <AppDateField
            v-model="values.endDate"
            type="date"
            :label="withWeekday('Bis', values.endDate)"
            placeholder="Wählen"
            :min="minEndDate"
            :disabled="locked"
          />
        </div>
        <div
          v-else
          class="grid grid-cols-[1.55fr_1fr_1fr] gap-2"
        >
          <AppDateField
            v-model="values.date"
            type="date"
            :label="withWeekday('Datum', values.date)"
            placeholder="Wählen"
            :min="minDate"
            :disabled="locked"
          />
          <AppDateField
            v-model="startTime"
            type="time"
            label="Start"
            placeholder="–"
            :disabled="locked"
            @focus="rememberTimes"
            @blur="timesBefore = null"
          />
          <AppDateField
            v-model="values.endTime"
            type="time"
            label="Ende"
            placeholder="–"
            :disabled="locked || !values.startTime"
          />
        </div>
        <EventLadvHint
          v-if="ladvDiff.date"
          field="Datum"
          :value="shortDateLabel(atNoon(ladvDiff.date))"
          :disabled="locked"
          @apply="applyLadv(moveFirstDay(values, ladvDiff.date))"
        />
        <EventLadvHint
          v-if="ladvDiff.startTime && !multiDay"
          field="Start"
          :value="`${ladvDiff.startTime} Uhr`"
          :disabled="locked"
          @apply="applyLadv(moveStart(values, ladvDiff.startTime))"
        />
        <AppSwitchRow
          v-model="multiDay"
          label="Mehrtägig"
          :disabled="locked"
          class="mt-2 -mb-2"
        />
      </div>

      <div>
        <label
          :for="`${id}-location`"
          :class="labelClass"
        >Ort</label>
        <EventLocationField
          v-if="eventTypeCapabilities[type].source === 'manual'"
          :id="`${id}-location`"
          v-model="values.location"
          :readonly="locked"
          :placeholder="texts.locationPlaceholder"
        />
        <!-- Ohne Vorschläge: Sie würden den Ort aus LADV versehentlich ersetzen. -->
        <UInput
          v-else
          :id="`${id}-location`"
          v-model="values.location"
          :readonly="locked"
          :placeholder="texts.locationPlaceholder"
          autocomplete="off"
          enterkeyhint="done"
          class="w-full"
          :ui="inputUi"
          @keydown.enter="blurField"
        />
        <EventLadvHint
          v-if="ladvDiff.location"
          field="Ort"
          :value="ladvDiff.location"
          :disabled="locked"
          class="-mb-2"
          @apply="applyLadv({ location: ladvDiff.location })"
        />
      </div>

      <div
        v-if="isCompetition"
        class="divide-y divide-accented border-y border-accented"
      >
        <div>
          <AppDateRow
            v-model="values.registrationDeadline"
            title="Meldeschluss"
            placeholder="Keine Angabe"
            :disabled="locked"
            :aria-describedby="`${id}-deadline-hint`"
          />
          <div
            :id="`${id}-deadline-hint`"
            aria-live="polite"
          >
            <p
              v-if="isDeadlineAfterEvent(values)"
              class="flex gap-2 pt-2.5 pb-3 text-sm font-semibold text-(--status-tentative)"
            >
              <UIcon
                name="i-ph-warning-circle"
                class="size-5 shrink-0"
              />
              Der Meldeschluss liegt nach dem Wettkampf.
            </p>
          </div>
          <EventLadvHint
            v-if="ladvDiff.registrationDeadline"
            field="Meldeschluss"
            :value="shortDateLabel(atNoon(ladvDiff.registrationDeadline))"
            :disabled="locked"
            class="-mt-2 mb-1"
            @apply="applyLadv({ registrationDeadline: ladvDiff.registrationDeadline })"
          />
        </div>
        <div>
          <AppChoiceRow
            v-model="values.raceType"
            title="Untergrund"
            :options="raceTypeOptions"
            :disabled="locked"
          />
          <EventLadvHint
            v-if="ladvDiff.raceType"
            field="Untergrund"
            :value="eventRaceTypeLabels[ladvDiff.raceType]!"
            :disabled="locked"
            class="-mt-2 mb-1"
            @apply="applyLadv({ raceType: ladvDiff.raceType })"
          />
        </div>
        <AppChoiceRow
          v-model="values.championshipType"
          title="Meisterschaft"
          :options="championshipOptions"
          :disabled="locked"
        />
        <AppChoiceRow
          v-if="canSetPriority"
          v-model="values.priority"
          title="Priorität"
          :options="priorityOptions"
          :disabled="locked"
        />
      </div>

      <div>
        <label
          :for="`${id}-description`"
          :class="labelClass"
        >Beschreibung</label>
        <AppGrowingTextarea
          :id="`${id}-description`"
          v-model="values.description"
          :readonly="locked"
          placeholder="Treffpunkt, Ablauf, was mitzubringen ist"
          class="min-h-24 w-full"
        />
      </div>

      <div v-if="hasOwnLink(type)">
        <label
          :for="`${id}-link`"
          :class="labelClass"
        >{{ texts.linkLabel }}</label>
        <UInput
          :id="`${id}-link`"
          v-model="values.announcementLink"
          type="url"
          :readonly="locked"
          placeholder="https://"
          autocomplete="off"
          enterkeyhint="done"
          class="w-full"
          :ui="inputUi"
          @blur="completeLinkField"
          @keydown.enter="blurField"
        />
      </div>
    </div>

    <template
      v-if="$slots.notice"
      #notice
    >
      <slot name="notice" />
    </template>

    <template #footer>
      <UButton
        :label="action.label"
        :loading="locked"
        :disabled="action.disabled || locked"
        class="h-12 justify-center px-4 text-base font-bold lg:px-6"
        :class="action.disabled ? 'disabled:bg-(--ui-border) disabled:text-muted disabled:opacity-100' : ''"
        @click="send"
      />
    </template>
  </AppFormPage>
</template>
