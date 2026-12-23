<script setup lang="ts">
import { atNoon, weekdayLabel } from '~~/shared/utils/calendar-day'
import { berlinDay } from '~~/shared/utils/deadlines'
import { completeLink, eventFormAction, eventFormTexts, isDeadlineAfterEvent, type EventFormValues } from '~~/shared/utils/event-form'
import { moveStart, type EventTimes } from '~~/shared/utils/event-times'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import type { EventType } from '~~/shared/utils/registration'

/** Felder eines Events mit festem Hauptbutton. Laden, Senden und Weiterleiten macht die Seite. */
const props = defineProps<{
  type: EventType
  canSetPriority: boolean
  /**
   * Speichert und führt weiter. `false`, wenn das nicht geklappt hat: Dann bleibt alles stehen,
   * und der Button ist wieder frei. Den Fehler meldet der Aufrufer.
   */
  submit: () => Promise<boolean>
}>()

defineSlots<{
  /** Über dem Button: wer benachrichtigt wird. Bei offener Tastatur ausgeblendet. */
  notice?: () => unknown
}>()

const values = defineModel<EventFormValues>('values', { required: true })

const id = useId()
const today = useToday()

const texts = computed(() => eventFormTexts(props.type))
const isCompetition = computed(() => eventTypeCapabilities[props.type].hasCompetitionMetadata)
const action = computed(() => eventFormAction(values.value, props.type, today.value))

const dateLabel = computed(() => values.value.date ? `Datum · ${weekdayLabel(atNoon(values.value.date))}` : 'Datum')

// Beim Tippen und Drehen kommen Zwischenwerte an. Das Ende wandert deshalb von dem Stand aus mit,
// den die Zeiten beim Betreten des Felds hatten.
let timesBefore: EventTimes | null = null
const startTime = computed({
  get: () => values.value.startTime,
  set: start => Object.assign(values.value, moveStart(timesBefore ?? values.value, start)),
})
function rememberTimes() {
  timesBefore = { startTime: values.value.startTime, endTime: values.value.endTime }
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
const locked = ref(false)

async function send() {
  if (locked.value || action.value.disabled) return
  locked.value = true
  blurField()
  if (!await props.submit()) locked.value = false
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
    <div class="flex flex-col gap-5">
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
      </div>

      <div class="grid grid-cols-[1.55fr_1fr_1fr] gap-2">
        <AppDateField
          v-model="values.date"
          type="date"
          :label="dateLabel"
          placeholder="Wählen"
          :min="berlinDay(today)"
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

      <div>
        <label
          :for="`${id}-location`"
          :class="labelClass"
        >Ort</label>
        <UInput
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
      </div>

      <div
        v-if="isCompetition"
        class="divide-y divide-default border-y border-default"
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
        </div>
        <AppChoiceRow
          v-model="values.raceType"
          title="Untergrund"
          :options="raceTypeOptions"
          :disabled="locked"
        />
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

      <div>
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
