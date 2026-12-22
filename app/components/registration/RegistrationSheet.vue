<script setup lang="ts">
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import type { EventDetail } from '~~/shared/types/events'
import { disciplineOptions, previousSelection, selectionIssue } from '~~/shared/utils/discipline-selection'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import { ladvAgeClassLabel } from '~~/shared/utils/ladv-labels'
import { isDeadlineLocked, unregisterWarning } from '~~/shared/utils/registration'
import { changedInputs, saveChangedInputs, type RegistrationInputs } from '~~/shared/utils/registration-inputs'

/**
 * Anmelde-Sheet für Wettkämpfe mit Wunschstand: anmelden, neu anmelden, ändern, abmelden.
 * Scheitert etwas, bleibt es mit den Eingaben offen.
 */
const props = defineProps<{
  event: EventDetail
  /** Lädt das Event neu; `false`, wenn das nicht ging. */
  reload: () => Promise<boolean>
  /** Siehe `AppSheet`: Nach dem Speichern steht in der Anmelde-Leiste ein anderer Button. */
  returnFocus: () => HTMLElement | null | undefined
}>()

const open = defineModel<boolean>('open', { default: false })

const toast = useToast()
const { user } = useUserSession()

const registration = computed(() => props.event.registrations.find(r => r.userId === user.value?.id) ?? null)
const ladvDisciplines = computed(() => registration.value?.ladvDisciplines ?? [])

// ─── Eingaben ─────────────────────────────────────────────────────────────────
// Der Ausgangszustand steht beim Öffnen fest: Lädt das Event zwischendurch neu, bleiben
// die Eingaben stehen, und gesendet wird nur, was das Mitglied selbst geändert hat.
const isRegistered = ref(false)
const deadlineLocked = ref(false)
const kept = ref<RegistrationDisciplinePair[]>([])
const saved = ref<RegistrationInputs>({ disciplines: [], notes: '' })
const inputs = ref<RegistrationInputs>({ disciplines: [], notes: '' })
const problem = ref('')
const running = ref<'save' | 'unregister' | null>(null)

const options = computed(() => disciplineOptions({
  wettbewerbe: props.event.ladvData?.wettbewerbe ?? [],
  athlete: { birthYear: user.value?.birthYear ?? null, gender: user.value?.gender ?? null },
  eventDate: props.event.date,
  keep: kept.value,
}))

function storedInputs(): RegistrationInputs {
  return {
    disciplines: registration.value?.wishDisciplines ?? [],
    notes: registration.value?.notes ?? '',
  }
}

function reset() {
  isRegistered.value = registration.value?.status === 'registered'
  deadlineLocked.value = isDeadlineLocked(props.event)
  problem.value = ''

  const stored = storedInputs()
  kept.value = [...stored.disciplines, ...ladvDisciplines.value]
  saved.value = stored
  inputs.value = isRegistered.value
    ? { ...stored }
    : { ...stored, disciplines: previousSelection(stored.disciplines, options.value) }
}

// Läuft noch eine Aktion, zeigt das erneut geöffnete Sheet weiter deren Eingaben.
watch(open, (isOpen) => {
  if (isOpen && !running.value) reset()
})

/** Warum sich nichts abschicken lässt; steht dann auf dem Button. */
const issue = computed(() => {
  if (deadlineLocked.value) return isRegistered.value ? null : 'Meldefrist abgelaufen'
  if (!options.value.length) return 'Keine Disziplinen verfügbar'
  return selectionIssue(inputs.value.disciplines)
})

const hint = computed(() => {
  if (deadlineLocked.value) {
    return isRegistered.value
      ? 'Nach der Meldefrist kannst du nur noch die Notiz ändern oder dich abmelden.'
      : null
  }
  if (isRegistered.value && ladvDisciplines.value.length) {
    return 'Du bist schon bei LADV gemeldet. Die Coaches werden über Änderungen informiert.'
  }
  return eventTypeCapabilities[props.event.type].hasLadvStandManagement
    ? 'Die Meldung bei LADV erfolgt durch die Coaches.'
    : null
})

/** „Bei LADV gemeldet“, mit Altersklasse, wenn sie von der gewählten abweicht */
function ladvStatus(discipline: string, ageClass: string | null) {
  const reported = ladvDisciplines.value.find(d => d.discipline === discipline)
  if (!reported) return null
  return ageClass && ageClass !== reported.ageClass
    ? `Bei LADV gemeldet: ${ladvAgeClassLabel(reported.ageClass)}`
    : 'Bei LADV gemeldet'
}

// ─── Speichern ────────────────────────────────────────────────────────────────
async function reloadEvent() {
  const reloaded = await props.reload()
  // Die Seite reicht das neue Event erst im nächsten Tick durch.
  await nextTick()
  return reloaded
}

/** Erst neu laden, dann schließen: So zeigt die Seite dahinter schon den neuen Stand. */
async function finish(title: string) {
  const reloaded = await reloadEvent()
  confirmOpen.value = false
  open.value = false
  toast.add({
    title,
    description: reloaded ? undefined : 'Die Seite zeigt noch den alten Stand. Lade sie neu, sobald du wieder Netz hast.',
    color: 'success',
  })
}

function fail(message: string) {
  // Die Frist kann abgelaufen sein, während das Sheet offen war.
  deadlineLocked.value = isDeadlineLocked(props.event)
  if (deadlineLocked.value && isRegistered.value) inputs.value.disciplines = saved.value.disciplines
  if (open.value) problem.value = message
  else toast.add({ title: message, color: 'error' })
}

async function run(kind: 'save' | 'unregister', action: () => Promise<void>) {
  // `open`: Tipps während des Schließens zählen nicht mehr.
  if (running.value || !open.value) return
  running.value = kind
  problem.value = ''
  try {
    await action()
  }
  finally {
    running.value = null
  }
}

async function register() {
  try {
    await $fetch(`/api/events/${props.event.id}/registrations`, {
      method: 'POST',
      body: { disciplines: inputs.value.disciplines, notes: inputs.value.notes.trim() || undefined },
    })
  }
  catch (error) {
    await reloadEvent()
    // Vielleicht ging nur die Antwort verloren, oder ein anderes Gerät war schneller.
    if (registration.value?.status === 'registered') {
      isRegistered.value = true
      saved.value = storedInputs()
    }
    if (!isRegistered.value || hasChanges()) {
      return fail(registrationErrorMessage(error, 'Die Anmeldung hat nicht geklappt. Versuche es noch einmal.'))
    }
  }
  await finish('Du bist angemeldet')
}

const hasChanges = () => Object.keys(changedInputs(saved.value, inputs.value)).length > 0

async function saveChanges() {
  if (!hasChanges()) {
    open.value = false
    return
  }
  const url = `/api/registrations/${registration.value!.id}`
  const before = saved.value
  const result = await saveChangedInputs(before, inputs.value, {
    disciplines: disciplines => $fetch(`${url}/wish-disciplines`, { method: 'PUT', body: { disciplines } }),
    notes: notes => $fetch(url, { method: 'PATCH', body: { notes } }),
  })
  saved.value = result.saved
  if (!result.errors.length) return finish('Änderungen gespeichert')

  await reloadEvent()
  fail(registrationErrorMessage(result.errors[0], result.saved === before
    ? 'Deine Änderungen wurden nicht gespeichert. Versuche es noch einmal.'
    : 'Es wurde nicht alles gespeichert. Versuche es noch einmal.'))
}

function submit() {
  if (issue.value) return
  run('save', isRegistered.value ? saveChanges : register)
}

// ─── Abmelden ─────────────────────────────────────────────────────────────────
const confirmOpen = ref(false)
const warning = ref('')

const unregisterButton = useTemplateRef('unregisterButton')
const confirmReturnFocus = () => open.value
  ? unregisterButton.value?.$el as HTMLElement | undefined
  : props.returnFocus()

function askToUnregister() {
  if (running.value) return
  const text = unregisterWarning(props.event, ladvDisciplines.value)
  if (!text) return unregister()
  warning.value = text
  confirmOpen.value = true
}

function unregister() {
  return run('unregister', async () => {
    try {
      await $fetch(`/api/registrations/${registration.value!.id}`, { method: 'PATCH', body: { status: 'canceled' } })
    }
    catch (error) {
      await reloadEvent()
      // Vielleicht ging nur die Antwort verloren.
      if (registration.value?.status !== 'canceled') {
        confirmOpen.value = false
        return fail(registrationErrorMessage(error, 'Das Abmelden hat nicht geklappt. Versuche es noch einmal.'))
      }
    }
    await finish('Du bist abgemeldet')
  })
}
</script>

<template>
  <AppSheet
    v-model:open="open"
    :title="isRegistered ? 'Anmeldung ändern' : 'Anmelden'"
    :return-focus="returnFocus"
  >
    <!-- Zeilen über die volle Breite, der Innenabstand des Sheets gilt hier nicht -->
    <RegistrationDisciplinePicker
      v-if="options.length"
      v-model="inputs.disciplines"
      :options="options"
      :readonly="deadlineLocked"
      :disabled="!!running"
      class="-mx-4"
    >
      <template #status="{ discipline, ageClass }">
        <span
          v-if="ladvStatus(discipline, ageClass)"
          class="flex items-center gap-1 text-sm font-medium text-(--status-positive)"
        >
          <UIcon
            name="i-ph-check-circle-fill"
            class="size-4 shrink-0"
          />
          {{ ladvStatus(discipline, ageClass) }}
        </span>
      </template>
    </RegistrationDisciplinePicker>
    <p
      v-else
      class="text-muted"
    >
      In den LADV-Daten stehen für diesen Wettkampf keine Disziplinen. Wende dich an die Coaches.
    </p>

    <label class="mt-3.5 block">
      <span class="mb-1.5 block font-semibold">
        Notiz <span class="text-sm font-normal text-muted">öffentlich, optional</span>
      </span>
      <UTextarea
        v-model="inputs.notes"
        :disabled="!!running"
        placeholder="z. B. Suche Mitfahrgelegenheit"
        class="w-full"
        :ui="{ base: 'min-h-12 py-3' }"
        size="xl"
        :rows="1"
        :maxrows="4"
        autoresize
      />
    </label>

    <template #footer="{ keyboardOpen }">
      <p
        v-if="problem"
        role="alert"
        class="mb-1 text-sm font-medium text-(--status-negative)"
      >
        {{ problem }}
      </p>
      <p
        v-if="hint && !keyboardOpen"
        class="mb-1 text-sm text-muted"
      >
        {{ hint }}
      </p>
      <UButton
        :label="issue ?? (isRegistered ? 'Änderungen speichern' : 'Anmelden')"
        :disabled="!!issue || !!running"
        :loading="running === 'save'"
        block
        class="h-12 text-base font-bold text-on-primary"
        :class="issue ? 'disabled:bg-accented disabled:text-muted disabled:opacity-100' : ''"
        @click="submit"
      />
      <UButton
        v-if="isRegistered && !keyboardOpen"
        ref="unregisterButton"
        label="Abmelden"
        color="error"
        variant="ghost"
        :disabled="!!running"
        :loading="running === 'unregister'"
        block
        class="-mt-1 h-12 text-base font-bold text-(--status-negative)"
        @click="askToUnregister"
      />
    </template>
  </AppSheet>

  <AppConfirm
    v-model:open="confirmOpen"
    title="Wirklich abmelden?"
    :description="warning"
    confirm-label="Abmelden"
    cancel-label="Angemeldet bleiben"
    destructive
    :loading="running === 'unregister'"
    :return-focus="confirmReturnFocus"
    @confirm="confirmOpen && unregister()"
  />
</template>
