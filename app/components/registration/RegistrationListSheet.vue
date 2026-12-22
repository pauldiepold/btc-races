<script setup lang="ts">
import type { EventDetail, RegistrationDetail } from '~~/shared/types/events'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import { getRegistrationLadvIndicator, type LadvIndicator } from '~~/shared/utils/ladv-diff'
import { compareDisciplines, ladvAgeClassLabel, ladvDisciplineLabel } from '~~/shared/utils/ladv-labels'
import { isRegistrationLocked, type RegistrationStatus } from '~~/shared/utils/registration'
import { registrationListView } from '~~/shared/utils/registration-list'
import { REGISTRATION_STATUS_CLASSES, type BadgeColor } from '~~/shared/utils/registration-ui'

/**
 * Alle Anmeldungen nach Status, mit Filter. Bei direkter Antwort führt die eigene Zeile zur
 * Notiz, bei LADV-Wettkämpfen führt für Coaches jede Zeile zur Coach-Ansicht.
 */
const props = defineProps<{
  event: EventDetail
  /** Lädt das Event neu; `false`, wenn das nicht ging. */
  reload: () => Promise<boolean>
}>()

const open = defineModel<boolean>('open', { default: false })

const toast = useToast()
const { user } = useUserSession()
const ownUserId = computed(() => user.value?.id ?? null)

const caps = computed(() => eventTypeCapabilities[props.event.type])

// ─── Reiter und Filter ────────────────────────────────────────────────────────
const status = ref<RegistrationStatus | null>(null)
const discipline = ref<string>()
const ageClass = ref<string>()

const view = computed(() => registrationListView({
  eventType: props.event.type,
  registrations: props.event.registrations,
  ownUserId: ownUserId.value,
  status: status.value,
  discipline: discipline.value,
  ageClass: ageClass.value,
}))

function resetFilters() {
  discipline.value = undefined
  ageClass.value = undefined
}

function selectTab(next: RegistrationStatus) {
  status.value = next
  resetFilters()
}

// Der erste Reiter wird beim Öffnen festgelegt: Er soll nicht umspringen, wenn er leer wird.
watch(open, (isOpen) => {
  if (!isOpen) return
  status.value = null
  selectTab(view.value.status)
})

const tabItems = computed(() => view.value.tabs.map(tab => ({ ...tab, value: tab.status })))

const ALL = 'all'
const filterSelects = computed(() => [
  {
    name: 'Disziplin',
    all: 'Alle Disziplinen',
    value: view.value.discipline,
    options: view.value.filters.disciplines.map(value => ({ value, label: ladvDisciplineLabel(value) })),
    select: (value?: string) => { discipline.value = value },
  },
  {
    name: 'Altersklasse',
    all: 'Alle Altersklassen',
    value: view.value.ageClass,
    options: view.value.filters.ageClasses.map(value => ({ value, label: ladvAgeClassLabel(value) })),
    select: (value?: string) => { ageClass.value = value },
  },
].filter(filter => filter.options.length))

// ─── Zeilen ───────────────────────────────────────────────────────────────────
const isOwn = (reg: RegistrationDetail) => reg.userId === ownUserId.value

function displayName(reg: RegistrationDetail) {
  return isOwn(reg) ? 'Du' : [reg.firstName, reg.lastName].filter(Boolean).join(' ') || 'Unbekannt'
}

function disciplineList(reg: RegistrationDetail) {
  return [...reg.wishDisciplines]
    .sort(compareDisciplines)
    .map(d => `${ladvDisciplineLabel(d.discipline)} · ${ladvAgeClassLabel(d.ageClass)}`)
    .join(', ') || undefined
}

function rowAction(reg: RegistrationDetail) {
  const open = isCoachView.value
    ? () => { coachRegistrationId.value = reg.id }
    : canEditNote(reg) ? () => { noteOpen.value = true } : null
  return open ? { 'onClick': open, 'aria-haspopup': 'dialog' as const } : {}
}

// ─── Eigene Notiz ─────────────────────────────────────────────────────────────
const noteOpen = ref(false)
const ownRegistration = computed(() => props.event.registrations.find(isOwn) ?? null)

/** Mit Wunschstand gehört die Notiz ins Anmelde-Sheet. */
function canEditNote(reg: RegistrationDetail) {
  return isOwn(reg) && !caps.value.hasWishDisciplines && !isRegistrationLocked(props.event)
}

// ─── Coach-Ansicht ────────────────────────────────────────────────────────────
const isCoachView = computed(() =>
  caps.value.hasLadvStandManagement && (user.value?.role === 'admin' || user.value?.role === 'superuser'),
)

const coachRegistrationId = ref<number | null>(null)
const coachOpen = computed({
  get: () => coachRegistrationId.value !== null,
  set: (isOpen) => {
    if (!isOpen) coachRegistrationId.value = null
  },
})
// Noch ein eigenes Modal statt `AppSheet`: Zurück soll es trotzdem zuerst schließen.
useSheetHistory(coachOpen)

async function onCoachSaved() {
  if (!await props.reload()) toast.add({ title: STALE_PAGE_HINT, color: 'warning' })
}

const LADV_INDICATOR_META: Record<Exclude<LadvIndicator, 'none'>, {
  color: BadgeColor
  icon: string
  iconClass: string
  label: string
  tooltip: string
}> = {
  ok: {
    color: 'success',
    icon: 'i-ph-check-circle',
    iconClass: 'text-success',
    label: 'LADV ok',
    tooltip: 'Wunsch- und LADV-Stand stimmen überein.',
  },
  diff: {
    color: 'warning',
    icon: 'i-ph-warning-circle',
    iconClass: 'text-warning',
    label: 'Diff',
    tooltip: 'Wunsch- und LADV-Stand weichen ab — Coach-Aktion offen.',
  },
  pending: {
    color: 'error',
    icon: 'i-ph-x-circle',
    iconClass: 'text-error',
    label: 'Abmelden offen',
    tooltip: 'Athlet ist abgemeldet, in LADV aber noch eingetragen.',
  },
}

function ladvIndicator(reg: RegistrationDetail) {
  const indicator = isCoachView.value ? getRegistrationLadvIndicator(reg) : 'none'
  return indicator === 'none' ? null : LADV_INDICATOR_META[indicator]
}

const ladvSummary = computed(() => {
  const indicators = props.event.registrations.map(getRegistrationLadvIndicator)
  return (['ok', 'diff', 'pending'] as const).map(key => ({
    ...LADV_INDICATOR_META[key],
    count: indicators.filter(indicator => indicator === key).length,
  }))
})
</script>

<template>
  <AppSheet
    v-model:open="open"
    title="Anmeldungen"
  >
    <ul
      v-if="isCoachView"
      aria-label="LADV-Stand"
      class="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted"
    >
      <li
        v-for="item in ladvSummary"
        :key="item.label"
        class="flex items-center gap-1.5"
      >
        <UIcon
          :name="item.icon"
          class="size-4"
          :class="item.iconClass"
        />
        <span class="font-medium text-highlighted">{{ item.count }}</span>
        {{ item.label }}
      </li>
    </ul>

    <!--
      Über die volle Breite, der Innenabstand des Sheets gilt hier nicht. Die Mindesthöhe
      hält das Sheet beim Wechsel zu einem kurzen Reiter ruhig.
    -->
    <UTabs
      :model-value="view.status"
      :items="tabItems"
      variant="link"
      color="neutral"
      class="-mx-4 min-h-[50dvh] gap-0 lg:min-h-96"
      :ui="{
        list: 'sticky top-0 z-10 mb-0 bg-elevated p-0',
        trigger: 'h-12 flex-auto gap-2 rounded-none px-2.5 text-[15px] font-semibold focus-visible:-outline-offset-2',
        indicator: 'bottom-0 h-0.5 rounded-none bg-primary',
      }"
      @update:model-value="selectTab($event as RegistrationStatus)"
    >
      <template #trailing="{ item }">
        <span
          class="min-w-6 rounded-sm px-1.5 py-px text-center font-display text-sm"
          :class="REGISTRATION_STATUS_CLASSES[item.status]"
        >{{ item.count }}</span>
      </template>

      <template #content>
        <div
          v-if="filterSelects.length"
          class="flex gap-2 border-b border-default px-4 py-3"
        >
          <USelect
            v-for="filter in filterSelects"
            :key="filter.name"
            :model-value="filter.value ?? ALL"
            :items="[{ value: ALL, label: filter.all }, ...filter.options]"
            :aria-label="`Nach ${filter.name} filtern`"
            :highlight="!!filter.value"
            size="xl"
            class="h-11 min-w-0 flex-1"
            :ui="{ content: 'w-auto min-w-(--reka-select-trigger-width) max-w-(--reka-select-content-available-width) lining-nums' }"
            @update:model-value="filter.select($event === ALL ? undefined : $event)"
          >
            <!-- „Alle Altersklassen“ passt bei 360 px nicht in den Button. -->
            {{ filter.options.find(option => option.value === filter.value)?.label ?? filter.name }}
          </USelect>
        </div>

        <ul
          v-if="view.visible.length"
          class="divide-y divide-default"
        >
          <li
            v-for="reg in view.visible"
            :key="reg.id"
          >
            <AppListRow
              :title="displayName(reg)"
              :description="disciplineList(reg)"
              :chevron="isCoachView"
              v-bind="rowAction(reg)"
            >
              <template #leading>
                <RegistrationAvatar
                  :person="reg"
                  :own="isOwn(reg)"
                  class="size-10 self-start text-sm"
                />
              </template>
              <template
                v-if="ladvIndicator(reg)"
                #badge
              >
                <UTooltip :text="ladvIndicator(reg)!.tooltip">
                  <UBadge
                    :icon="ladvIndicator(reg)!.icon"
                    :label="ladvIndicator(reg)!.label"
                    :color="ladvIndicator(reg)!.color"
                    variant="subtle"
                    size="sm"
                  />
                </UTooltip>
              </template>
              <span
                v-if="reg.notes"
                class="mt-0.5 block text-sm whitespace-pre-line"
              >„{{ reg.notes }}“</span>
              <span
                v-if="canEditNote(reg)"
                class="mt-1 flex items-center gap-1.5 text-sm font-semibold"
              >
                <UIcon
                  name="i-ph-pencil-simple"
                  class="size-4 shrink-0"
                />
                {{ reg.notes ? 'Notiz ändern' : 'Notiz hinzufügen' }}
              </span>
            </AppListRow>
          </li>
        </ul>

        <!-- Greift ein Filter, steht auch jemand im Reiter: Dann passt nur die Kombination nicht. -->
        <div
          v-else
          class="px-4 py-10 text-center text-muted"
        >
          <p>{{ filterSelects.length ? 'Keine Anmeldung passt zu beiden Filtern.' : 'Hier steht noch niemand.' }}</p>
          <UButton
            v-if="filterSelects.length"
            label="Filter zurücksetzen"
            color="neutral"
            variant="outline"
            class="mt-3 h-11 bg-transparent"
            @click="resetFilters"
          />
        </div>
      </template>
    </UTabs>
  </AppSheet>

  <RegistrationNoteSheet
    v-model:open="noteOpen"
    :registration="ownRegistration"
    :reload="reload"
  />

  <RegistrationCoachModal
    v-if="coachRegistrationId !== null"
    v-model:open="coachOpen"
    :registration-id="coachRegistrationId"
    @done="onCoachSaved"
  />
</template>
