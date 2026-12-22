<script setup lang="ts">
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import type { RegistrationCoachView } from '~~/shared/types/events'
import { disciplineOptions, sameDisciplines, selectionIssue } from '~~/shared/utils/discipline-selection'
import { getLadvLineState, getLadvRemovals } from '~~/shared/utils/ladv-diff'
import { ladvAgeClassLabel } from '~~/shared/utils/ladv-labels'
import type { RegistrationStatus } from '~~/shared/utils/registration'
import { REGISTRATION_STATUS_CLASSES, REGISTRATION_STATUS_LABELS } from '~~/shared/utils/registration-ui'

/**
 * Coach-Ansicht: LADV-Stand und Status einer Anmeldung pflegen. Scheitert das Speichern,
 * bleibt sie mit den Eingaben offen.
 *
 * Je Person mit `:key` einhängen: Läuft das Speichern noch, während schon die nächste
 * Person offen ist, bleibt deren Ansicht davon unberührt.
 */
const props = defineProps<{
  registrationId: number
  person: { firstName: string | null, lastName: string | null }
  eventName: string
  /** Lädt die Seite dahinter neu; `false`, wenn das nicht ging. */
  reload: () => Promise<boolean>
  /** Siehe `AppSheet`: Nach dem Speichern kann die angetippte Zeile weg sein. */
  returnFocus: () => HTMLElement | null | undefined
}>()

const open = defineModel<boolean>('open', { default: false })

const toast = useToast()

const fullName = computed(() =>
  [props.person.firstName, props.person.lastName].filter(Boolean).join(' ') || 'Unbekannt',
)

// ─── Laden und Eingaben ───────────────────────────────────────────────────────
const registration = ref<RegistrationCoachView | null>(null)
const loadFailed = ref(false)
const selection = ref<RegistrationDisciplinePair[]>([])
const status = ref<RegistrationStatus>('registered')
const problem = ref('')
const saving = ref(false)

let latestLoad = 0

async function load() {
  const request = ++latestLoad
  registration.value = null
  loadFailed.value = false
  problem.value = ''
  try {
    const loaded = await $fetch<RegistrationCoachView>(`/api/registrations/${props.registrationId}`)
    if (request !== latestLoad) return
    registration.value = loaded
    selection.value = loaded.wishDisciplines
    status.value = loaded.status
    storedStand = undefined
  }
  catch {
    if (request === latestLoad) loadFailed.value = true
  }
}

// Läuft das Speichern noch, zeigt die erneut geöffnete Ansicht weiter dessen Eingaben.
watch(open, (isOpen) => {
  if (isOpen && !saving.value) load()
}, { immediate: true })

const isCanceled = computed(() => status.value === 'canceled')
const ladvDisciplines = computed(() => registration.value?.ladvDisciplines ?? null)

// ─── Disziplinen ──────────────────────────────────────────────────────────────
const options = computed(() => registration.value
  ? disciplineOptions({
      wettbewerbe: registration.value.event.wettbewerbe,
      athlete: registration.value,
      eventDate: registration.value.event.date,
      keep: [...registration.value.wishDisciplines, ...ladvDisciplines.value ?? []],
    })
  : [],
)

/** Abgemeldet gilt keine Auswahl: Alles, was noch bei LADV steht, ist abzumelden. */
const wanted = computed({
  get: () => isCanceled.value ? [] : selection.value,
  set: (disciplines) => { selection.value = disciplines },
})

const isFirstReport = computed(() => !isCanceled.value && ladvDisciplines.value === null && selection.value.length > 0)

/** Was bei LADV für diese Zeile zu tun oder schon erledigt ist. */
function ladvState(discipline: string, ageClass: string | null) {
  if (ageClass === null) {
    return getLadvRemovals(wanted.value, ladvDisciplines.value).some(d => d.discipline === discipline)
      ? { label: 'In LADV abmelden', icon: 'i-ph-x-circle-fill', class: 'text-(--status-negative)' }
      : null
  }
  const state = getLadvLineState({ discipline, ageClass }, ladvDisciplines.value)
  switch (state.type) {
    case 'ok':
      return { label: 'In LADV gemeldet', icon: 'i-ph-check-circle-fill', class: 'text-(--status-positive)' }
    case 'update':
      return {
        label: `Altersklasse in LADV ändern (war: ${ladvAgeClassLabel(state.previousAgeClass)})`,
        icon: 'i-ph-warning-circle-fill',
        class: 'text-(--status-tentative)',
      }
    default:
      return { label: 'In LADV anmelden', icon: 'i-ph-plus-circle-fill', class: 'text-(--status-tentative)' }
  }
}

// ─── Speichern ────────────────────────────────────────────────────────────────
const issue = computed(() => isCanceled.value ? null : selectionIssue(selection.value))

/** Schon gespeicherter Stand: Ein zweiter Versuch soll die E-Mail nicht noch einmal auslösen. */
let storedStand: RegistrationDisciplinePair[] | null | undefined

function isStored(stand: RegistrationDisciplinePair[] | null) {
  if (storedStand === undefined) return false
  return stand && storedStand ? sameDisciplines(stand, storedStand) : stand === storedStand
}

async function save() {
  // `open`: Tipps während des Schließens zählen nicht mehr.
  if (saving.value || !open.value || !registration.value || issue.value) return
  saving.value = true
  problem.value = ''
  const url = `/api/registrations/${props.registrationId}`
  try {
    const disciplines = isCanceled.value ? null : wanted.value
    if (!isStored(disciplines)) {
      await $fetch(`${url}/ladv-stand`, { method: 'PUT', body: { disciplines } })
      storedStand = disciplines
      registration.value = {
        ...registration.value,
        ladvDisciplines: disciplines,
        wishDisciplines: disciplines ?? registration.value.wishDisciplines,
      }
    }
    if (status.value !== registration.value.status) {
      await $fetch(url, { method: 'PATCH', body: { status: status.value, silent: true } })
    }

    // Erst neu laden, dann schließen: So zeigt die Seite dahinter schon den neuen Stand.
    const reloaded = await props.reload()
    open.value = false
    toast.add({ title: 'Gespeichert', description: reloaded ? undefined : STALE_PAGE_HINT, color: 'success' })
  }
  catch {
    await props.reload()
    const message = storedStand === undefined
      ? 'Das Speichern hat nicht geklappt. Versuche es noch einmal.'
      : 'Es wurde nicht alles gespeichert. Versuche es noch einmal.'
    if (open.value) problem.value = message
    else toast.add({ title: `${fullName.value}: ${message}`, color: 'error' })
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <AppSheet
    v-model:open="open"
    :title="fullName"
    :description="eventName"
    :return-focus="returnFocus"
  >
    <div
      v-if="loadFailed"
      class="py-10 text-center"
    >
      <p class="mb-4 text-muted">
        Die Anmeldung konnte nicht geladen werden.
      </p>
      <UButton
        label="Erneut versuchen"
        color="neutral"
        variant="outline"
        class="h-11 bg-transparent"
        @click="load"
      />
    </div>

    <div
      v-else-if="!registration"
      role="status"
      aria-label="Anmeldung wird geladen"
      class="space-y-3 pt-3"
    >
      <USkeleton
        v-for="i in 5"
        :key="i"
        class="h-12 w-full"
      />
    </div>

    <template v-else>
      <!-- Zeilen über die volle Breite, der Innenabstand des Sheets gilt hier nicht -->
      <div
        v-if="registration.event.ladvId"
        class="-mx-4 mt-2 divide-y divide-default border-t border-default"
      >
        <AppListRow
          icon="i-ph-arrow-up-right"
          :title="isCanceled ? 'In LADV abmelden' : 'Zur LADV-Meldung'"
          :to="`https://ladv.de/meldung/addathlet/${registration.event.ladvId}`"
          external
        />
        <AppListRow
          icon="i-ph-list-checks"
          title="Zur LADV-Meldeliste"
          :to="`https://ladv.de/meldung/anmeldungen/${registration.event.ladvId}`"
          external
        />
      </div>

      <p
        v-if="isFirstReport"
        class="-mx-4 border-t border-default px-4 py-2.5 text-sm text-muted"
      >
        Erstmeldung: Alle Disziplinen müssen in LADV angemeldet werden.
      </p>
      <RegistrationDisciplinePicker
        v-if="isCanceled ? ladvDisciplines?.length : options.length"
        v-model="wanted"
        :options="options"
        :readonly="isCanceled"
        :deselected="ladvDisciplines ?? []"
        deselected-label=""
        :disabled="saving"
        class="-mx-4"
      >
        <template #status="{ discipline, ageClass }">
          <span
            v-if="ladvState(discipline, ageClass)"
            class="flex items-start gap-1 text-sm font-medium"
            :class="ladvState(discipline, ageClass)!.class"
          >
            <UIcon
              :name="ladvState(discipline, ageClass)!.icon"
              class="mt-0.5 size-4 shrink-0"
            />
            {{ ladvState(discipline, ageClass)!.label }}
          </span>
        </template>
      </RegistrationDisciplinePicker>
      <p
        v-else
        class="-mx-4 border-y border-default px-4 py-3 text-muted"
      >
        {{ isCanceled
          ? 'Bei LADV ist nichts gemeldet.'
          : 'In den LADV-Daten stehen für diesen Wettkampf keine Disziplinen.' }}
      </p>

      <div
        role="group"
        aria-label="Anmeldestatus"
        class="mt-4"
      >
        <p class="mb-1.5 font-semibold">
          Anmeldestatus
          <span
            v-if="status !== registration.status"
            class="text-sm font-normal text-(--status-tentative)"
          >noch nicht gespeichert</span>
        </p>
        <div class="flex gap-2">
          <UButton
            v-for="value in (['registered', 'canceled'] as const)"
            :key="value"
            :label="REGISTRATION_STATUS_LABELS[value]"
            :icon="status === value ? 'i-ph-check-bold' : undefined"
            :aria-pressed="status === value"
            :disabled="saving"
            color="neutral"
            variant="outline"
            block
            class="h-11 flex-1"
            :class="status === value ? REGISTRATION_STATUS_CLASSES[value] : 'bg-transparent'"
            @click="status = value"
          />
        </div>
      </div>
    </template>

    <template
      v-if="registration"
      #footer
    >
      <p
        v-if="problem"
        role="alert"
        class="mb-1 text-sm font-medium text-(--status-negative)"
      >
        {{ problem }}
      </p>
      <p class="mb-1 text-sm text-muted">
        {{ person.firstName || 'Das Mitglied' }} wird über diese Änderung per E-Mail informiert.
      </p>
      <UButton
        :label="issue ?? (isCanceled ? 'Die Meldung ist in LADV storniert' : 'Dieser Stand ist in LADV gemeldet')"
        :color="isCanceled ? 'error' : 'primary'"
        :disabled="!!issue || saving"
        :loading="saving"
        block
        class="h-12 text-base font-bold"
        :class="[
          isCanceled ? '' : 'text-on-primary',
          issue ? 'disabled:bg-accented disabled:text-muted disabled:opacity-100' : '',
        ]"
        @click="save"
      />
    </template>
  </AppSheet>
</template>
