<script setup lang="ts">
import type { AdminMemberListItem } from '~~/shared/types/members'
import type { RegistrationDisciplinePair } from '~~/shared/types/db'
import type { EventDetail } from '~~/shared/types/events'
import { disciplineOptions } from '~~/shared/utils/registration/discipline-selection'
import { ladvMeldungLinks } from '~~/shared/utils/ladv/ladv'
import { eventTypeCapabilities, getValidInitialStatuses } from '~~/shared/utils/event/event-types/capabilities'
import { memberCandidates, type MemberCandidate } from '~~/shared/utils/registration/member-registration'
import { getInitialStatus, registrationIssue, type RegistrationStatus } from '~~/shared/utils/registration/registration'
import { REGISTRATION_ACTION_LABELS, REGISTRATION_STATUS_CLASSES } from '~~/shared/utils/registration/registration-ui'

/**
 * „Person anmelden“ für Coaches: erst das Mitglied suchen, dann das Formular zum Event-Typ.
 * „Zurück“ führt vom Formular zur Suche und von dort zur Seite. Scheitert das Speichern,
 * bleibt das Sheet mit den Eingaben offen.
 */
const props = defineProps<{
  event: EventDetail
  /** Lädt das Event neu; `false`, wenn das nicht ging. */
  reload: () => Promise<boolean>
  /** Siehe `AppSheet`: Der Eintrag im Verwalten-Menü ist beim Schließen nicht mehr da. */
  returnFocus: () => HTMLElement | null | undefined
}>()

const open = defineModel<boolean>('open', { default: false })

const toast = useToast()
const caps = computed(() => eventTypeCapabilities[props.event.type])
const sheet = useTemplateRef('sheet')

// ─── Mitglieder ───────────────────────────────────────────────────────────────
const members = ref<AdminMemberListItem[] | null>(null)
const loadFailed = ref(false)
let loading = false

async function loadMembers() {
  if (members.value || loading) return
  loading = true
  loadFailed.value = false
  try {
    members.value = await $fetch<AdminMemberListItem[]>('/api/admin/members')
  }
  catch {
    loadFailed.value = true
  }
  finally {
    loading = false
  }
}

const query = ref('')
const candidates = computed(() => memberCandidates(members.value ?? [], {
  query: query.value,
  registrations: props.event.registrations,
  needsStartpass: caps.value.hasLadvStandManagement,
}))
const shown = computed(() => candidates.value.slice(0, 50))

type Candidate = MemberCandidate<AdminMemberListItem>

function blockedInfo({ blocked, reactivates }: Candidate) {
  if (blocked === 'no-startpass') {
    return { label: 'Kein Startpass', hint: 'Wende dich an den Vorstand', color: 'error' as const }
  }
  if (blocked === 'registered') {
    return {
      label: 'Bereits angemeldet',
      hint: caps.value.hasLadvStandManagement ? 'Bearbeiten unter „Anmeldungen“' : null,
      color: 'neutral' as const,
    }
  }
  return reactivates ? { label: 'Abgemeldet', hint: 'Wird reaktiviert', color: 'warning' as const } : null
}

// ─── Formular ─────────────────────────────────────────────────────────────────
const selected = shallowRef<Candidate | null>(null)
const selection = ref<RegistrationDisciplinePair[]>([])
const status = ref<RegistrationStatus>('registered')
const notes = ref('')
const reportedToLadv = ref(false)
const problem = ref('')
const saving = ref(false)

function select(candidate: Candidate) {
  if (candidate.blocked) return
  blur()
  selected.value = candidate
  selection.value = []
  status.value = getInitialStatus(props.event.type)
  notes.value = ''
  reportedToLadv.value = false
  problem.value = ''
  sheet.value?.scrollToTop()
}

function backToSearch() {
  blur()
  selected.value = null
  sheet.value?.scrollToTop()
}

/** Ein verschwindendes Feld meldet in Safari kein `focusout`, die Tastatur bliebe offen. */
function blur() {
  (document.activeElement as HTMLElement | null)?.blur()
}

// Das Formular hat einen eigenen Eintrag im Verlauf, über dem des Sheets.
useSheetHistory(computed({
  get: () => open.value && !!selected.value,
  set: (isOpen) => { if (!isOpen) backToSearch() },
}))

/** Zählt die Öffnungen: Ein spätes Ergebnis soll das erneut geöffnete Sheet nicht schließen. */
let opening = 0

// `sync`: Das alte Formular muss weg sein, bevor sich das Sheet in den Verlauf einträgt.
watch(open, (isOpen) => {
  if (!isOpen) return
  opening++
  selected.value = null
  query.value = ''
  saving.value = false
  loadMembers()
}, { flush: 'sync' })

const options = computed(() => disciplineOptions({
  wettbewerbe: props.event.ladvData?.wettbewerbe ?? [],
  athlete: selected.value?.member ?? { birthYear: null, gender: null },
  eventDate: props.event.date,
}))

/** Steht statt „Anmelden“ auf dem Button. */
const issue = computed(() => caps.value.hasWishDisciplines
  ? registrationIssue({
      isRegistered: false,
      deadlineLocked: false,
      hasOptions: options.value.length > 0,
      selection: selection.value,
    })
  : null,
)

async function submit() {
  const target = selected.value
  // `open`: Tipps während des Schließens zählen nicht mehr.
  if (!target || saving.value || !open.value || issue.value) return
  const session = opening
  const stillShown = () => open.value && session === opening && selected.value === target
  saving.value = true
  problem.value = ''
  try {
    await $fetch(`/api/events/${props.event.id}/admin-register`, {
      method: 'POST',
      body: {
        userId: target.member.id,
        status: status.value,
        notes: notes.value.trim() || undefined,
        disciplines: caps.value.hasWishDisciplines ? selection.value : undefined,
        setLadvStandImmediately: caps.value.hasLadvStandManagement ? reportedToLadv.value : undefined,
      },
    })
    // Erst neu laden, dann schließen: So zeigt die Seite dahinter schon den neuen Stand.
    const reloaded = await props.reload()
    if (stillShown()) open.value = false
    toast.add({
      title: target.reactivates ? `${target.name} reaktiviert` : `${target.name} angemeldet`,
      description: reloaded ? undefined : STALE_PAGE_HINT,
      color: 'success',
    })
  }
  catch (error) {
    // Vielleicht ist die Person inzwischen angemeldet; die Suche zeigt es dann.
    await props.reload()
    const message = adminRegistrationErrorMessage(error, target.name)
    if (stillShown()) problem.value = message
    else toast.add({ title: `${target.name}: Anmeldung fehlgeschlagen`, description: message, color: 'error' })
  }
  finally {
    if (session === opening) saving.value = false
  }
}
</script>

<template>
  <AppSheet
    ref="sheet"
    v-model:open="open"
    title="Person anmelden"
    :description="event.name"
    :return-focus="returnFocus"
  >
    <!-- Mindesthöhe: Sonst spränge das Suchfeld, während die Trefferliste schrumpft. -->
    <div
      v-if="!selected"
      class="-mx-4 min-h-[50dvh] lg:min-h-96"
    >
      <div class="sticky top-0 z-10 border-b border-default bg-elevated px-4 py-2">
        <UInput
          v-model="query"
          type="search"
          enterkeyhint="search"
          icon="i-ph-magnifying-glass"
          placeholder="Name oder E-Mail"
          aria-label="Mitglied suchen"
          size="xl"
          class="w-full"
          autofocus
          @keydown.enter="blur"
        />
      </div>

      <div
        v-if="loadFailed"
        class="px-4 py-10 text-center"
      >
        <p class="mb-4 text-muted">
          Die Mitgliederliste konnte nicht geladen werden.
        </p>
        <UButton
          label="Erneut versuchen"
          color="neutral"
          variant="outline"
          class="h-11 bg-transparent"
          @click="loadMembers"
        />
      </div>
      <div
        v-else-if="!members"
        role="status"
        aria-label="Mitglieder werden geladen"
        class="space-y-3 px-4 pt-3"
      >
        <USkeleton
          v-for="i in 5"
          :key="i"
          class="h-14 w-full"
        />
      </div>
      <p
        v-else-if="!candidates.length"
        role="status"
        class="px-4 py-10 text-center text-muted"
      >
        Keine Treffer.
      </p>
      <template v-else>
        <ul
          aria-label="Mitglieder"
          class="divide-y divide-accented"
        >
          <li
            v-for="candidate in shown"
            :key="candidate.member.id"
          >
            <AppListRow
              :title="candidate.name"
              :description="candidate.member.email"
              :class="candidate.blocked ? 'opacity-60' : ''"
              v-bind="candidate.blocked ? {} : { onClick: () => select(candidate) }"
            >
              <template #leading>
                <RegistrationAvatar
                  :person="candidate.member"
                  class="size-10 self-start text-sm"
                />
              </template>
              <template
                v-if="blockedInfo(candidate)"
                #badge
              >
                <UBadge
                  :label="blockedInfo(candidate)!.label"
                  :color="blockedInfo(candidate)!.color"
                  variant="subtle"
                  size="sm"
                />
              </template>
              <span
                v-if="blockedInfo(candidate)?.hint"
                class="block text-sm text-muted"
              >{{ blockedInfo(candidate)!.hint }}</span>
            </AppListRow>
          </li>
        </ul>
        <p
          v-if="candidates.length > shown.length"
          class="px-4 py-3 text-center text-sm text-muted"
        >
          {{ candidates.length - shown.length }} weitere. Verfeinere die Suche.
        </p>
      </template>
    </div>

    <template v-else>
      <div class="flex items-center gap-3 py-2">
        <RegistrationAvatar
          :person="selected.member"
          class="size-10 text-sm"
        />
        <div class="min-w-0 flex-1 leading-snug">
          <p class="truncate font-semibold">
            {{ selected.name }}
          </p>
          <p class="truncate text-sm text-muted">
            {{ selected.member.email }}
          </p>
        </div>
        <UButton
          icon="i-ph-arrow-left"
          label="Andere"
          aria-label="Andere Person wählen"
          color="neutral"
          variant="ghost"
          :disabled="saving"
          class="h-11 shrink-0"
          @click="backToSearch"
        />
      </div>

      <p
        v-if="selected.reactivates"
        class="mb-3 rounded-sm bg-(--status-tentative-bg) px-3 py-2 text-sm text-(--status-tentative)"
      >
        Die abgemeldete Anmeldung wird reaktiviert.
        <template v-if="caps.hasLadvStandManagement">
          Ein LADV-Stand bleibt erhalten, anpassen kannst du ihn in der Coach-Ansicht.
        </template>
      </p>

      <template v-if="caps.hasWishDisciplines">
        <!-- Zeilen über die volle Breite, der Innenabstand des Sheets gilt hier nicht -->
        <RegistrationDisciplinePicker
          v-if="options.length"
          v-model="selection"
          :options="options"
          :disabled="saving"
          class="-mx-4"
        />
        <p
          v-else
          class="-mx-4 border-y border-accented px-4 py-3 text-muted"
        >
          In den LADV-Daten stehen für diesen Wettkampf keine Disziplinen.
        </p>
      </template>

      <div
        v-else
        role="group"
        aria-label="Antwort"
      >
        <p class="mb-1.5 font-semibold">
          Antwort
        </p>
        <div class="flex gap-2">
          <UButton
            v-for="value in getValidInitialStatuses(event.type)"
            :key="value"
            :label="REGISTRATION_ACTION_LABELS[value]"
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

      <label class="mt-3.5 block">
        <span class="mb-1.5 block font-semibold">
          Notiz <span class="text-sm font-normal text-muted">öffentlich, optional</span>
        </span>
        <UTextarea
          v-model="notes"
          :disabled="saving"
          class="w-full"
          :ui="{ base: 'min-h-12 py-3' }"
          size="xl"
          :rows="1"
          :maxrows="4"
          autoresize
        />
      </label>

      <template v-if="caps.hasLadvStandManagement">
        <UCheckbox
          v-model="reportedToLadv"
          :disabled="saving"
          label="Ich habe in LADV bereits gemeldet"
          description="Setzt den LADV-Stand direkt identisch zum Wunschstand."
          size="xl"
          class="mt-4"
          :ui="{ base: 'size-[22px]' }"
        />
        <div
          v-if="event.ladvId"
          class="-mx-4 mt-4 divide-y divide-accented border-t border-accented"
        >
          <AppListRow
            icon="i-ph-clipboard-text"
            title="Zur LADV-Meldung"
            :to="ladvMeldungLinks(event.ladvId).entry"
            external
          />
          <AppListRow
            icon="i-ph-list-checks"
            title="Zur LADV-Meldeliste"
            :to="ladvMeldungLinks(event.ladvId).list"
            external
          />
        </div>
      </template>
    </template>

    <template
      v-if="selected"
      #footer
    >
      <p
        v-if="problem"
        role="alert"
        class="mb-1 text-sm font-medium text-(--status-negative)"
      >
        {{ problem }}
      </p>
      <UButton
        :label="issue ?? (selected.reactivates ? 'Reaktivieren' : 'Anmelden')"
        :disabled="!!issue || saving"
        :loading="saving"
        block
        class="h-12 text-base font-bold"
        :class="issue ? 'disabled:bg-accented disabled:text-muted disabled:opacity-100' : ''"
        @click="submit"
      />
    </template>
  </AppSheet>
</template>
