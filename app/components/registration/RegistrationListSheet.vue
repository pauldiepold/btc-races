<script setup lang="ts">
import { can } from '~~/shared/utils/member/permissions'
import type { EventDetail, RegistrationDetail } from '~~/shared/types/events'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import { ladvTodo } from '~~/shared/utils/ladv/ladv-diff'
import { ladvAgeClassLabel, ladvDisciplineLabel } from '~~/shared/utils/ladv/ladv-labels'
import { isRegistrationLocked, type RegistrationStatus } from '~~/shared/utils/registration/registration'
import { ownFirst, registrationListView } from '~~/shared/utils/registration/registration-list'

/**
 * Alle Anmeldungen nach Status, mit Filter. Bei direkter Antwort führt die eigene Zeile zur
 * Notiz, bei LADV-Wettkämpfen führt für Coaches jede Zeile zur Coach-Ansicht.
 */
const props = defineProps<{
  event: EventDetail
  /** Aus `useToday`: Bei einem vergangenen Event ist die eigene Antwort gesperrt */
  today: Date
  /** Lädt das Event neu; `false`, wenn das nicht ging. */
  reload: () => Promise<boolean>
  /** Siehe `AppSheet`. */
  returnFocus?: () => HTMLElement | null | undefined
}>()

const open = defineModel<boolean>('open', { default: false })
/** Für Coaches: nur Personen mit offenem LADV-Todo, aus allen Status. */
const todosOnly = defineModel<boolean>('todosOnly', { default: false })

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

function select(reg: RegistrationDetail, trigger: HTMLElement) {
  if (isCoachView.value) openCoach(reg, trigger)
  else noteOpen.value = true
}

// ─── Eigene Notiz ─────────────────────────────────────────────────────────────
const noteOpen = ref(false)
const ownRegistration = computed(() => props.event.registrations.find(isOwn) ?? null)

/** Mit Wunschstand gehört die Notiz ins Anmelde-Sheet. */
function canEditNote(reg: RegistrationDetail) {
  return isOwn(reg) && !caps.value.hasWishDisciplines && !isRegistrationLocked(props.event, props.today)
}

// ─── Coach-Ansicht ────────────────────────────────────────────────────────────
const isCoachView = computed(() =>
  caps.value.hasLadvStandManagement && can(user.value, 'registrations.manage'),
)

const coachRegistration = ref<RegistrationDetail | null>(null)
const coachOpen = ref(false)
let coachTrigger: HTMLElement | null = null

async function openCoach(reg: RegistrationDetail, trigger: HTMLElement) {
  coachRegistration.value = reg
  coachTrigger = trigger
  // Die Coach-Ansicht erst für diese Person einhängen, dann öffnen.
  await nextTick()
  coachOpen.value = true
}

// Nach dem Speichern kann die Zeile weg sein: anderer Reiter oder kein Todo mehr.
const list = useTemplateRef<HTMLElement>('list')
// Fokus auf einen anderen als den offenen Reiter würde dorthin wechseln.
const coachReturnFocus = () => coachTrigger?.isConnected
  ? coachTrigger
  : list.value?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"], [data-show-all]')

const todos = computed(() => ownFirst(props.event.registrations.filter(ladvTodo), ownUserId.value))
const showTodos = computed(() => todosOnly.value && isCoachView.value)

const sheet = useTemplateRef('sheet')

/** Wechselt die Ansicht im offenen Sheet, sie beginnt oben. Der angetippte Button verschwindet dabei, der Fokus geht zum Gegenstück. */
async function switchView(toTodos: boolean) {
  todosOnly.value = toTodos
  await nextTick()
  sheet.value?.scrollToTop()
  const target = list.value?.querySelector<HTMLElement>(toTodos ? '[data-show-all]' : '[data-show-todos]')
    ?? list.value?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  target?.focus({ preventScroll: true })
}
</script>

<template>
  <AppSheet
    ref="sheet"
    v-model:open="open"
    title="Anmeldungen"
    :return-focus="returnFocus"
  >
    <div ref="list">
      <UButton
        v-if="isCoachView && !showTodos && todos.length"
        data-show-todos
        :label="todos.length === 1 ? '1 LADV-Todo offen' : `${todos.length} LADV-Todos offen`"
        icon="i-ph-warning-circle-fill"
        trailing-icon="i-ph-caret-right"
        color="neutral"
        variant="ghost"
        class="-ms-2 mb-1 h-11 gap-2 px-2 text-[15px] font-semibold"
        :ui="{ leadingIcon: 'size-5 text-(--status-tentative)', trailingIcon: 'size-4 text-muted' }"
        @click="switchView(true)"
      />

      <div
        v-if="showTodos"
        class="-mx-4 min-h-[50dvh] lg:min-h-96"
      >
        <div class="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-default bg-elevated py-1 pr-1 pl-4">
          <h3 class="font-display font-semibold">
            LADV-Todos
          </h3>
          <UButton
            data-show-all
            label="Alle Anmeldungen"
            color="neutral"
            variant="ghost"
            class="h-11"
            @click="switchView(false)"
          />
        </div>
        <ul
          v-if="todos.length"
          class="divide-y divide-accented"
        >
          <li
            v-for="reg in todos"
            :key="reg.id"
          >
            <RegistrationListItem
              :registration="reg"
              :own="isOwn(reg)"
              coach
              @select="select(reg, $event)"
            />
          </li>
        </ul>
        <p
          v-else
          class="px-4 py-10 text-center text-muted"
        >
          Alle LADV-Todos sind erledigt.
        </p>
      </div>

      <!--
        Über die volle Breite, der Innenabstand des Sheets gilt hier nicht. Die Mindesthöhe
        hält das Sheet beim Wechsel zu einem kurzen Reiter ruhig.
      -->
      <UTabs
        v-else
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
          <span class="font-display font-medium text-muted">{{ item.count }}</span>
        </template>

        <template #content>
          <div
            v-if="filterSelects.length"
            class="flex gap-2 border-b border-accented px-4 py-3"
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
            class="divide-y divide-accented"
          >
            <li
              v-for="reg in view.visible"
              :key="reg.id"
            >
              <RegistrationListItem
                :registration="reg"
                :own="isOwn(reg)"
                :coach="isCoachView"
                :can-edit-note="canEditNote(reg)"
                @select="select(reg, $event)"
              />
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
    </div>
  </AppSheet>

  <RegistrationNoteSheet
    v-model:open="noteOpen"
    :registration="ownRegistration"
    :reload="reload"
  />

  <RegistrationCoachSheet
    v-if="coachRegistration"
    :key="coachRegistration.id"
    v-model:open="coachOpen"
    :registration-id="coachRegistration.id"
    :person="coachRegistration"
    :event-name="event.name"
    :reload="reload"
    :return-focus="coachReturnFocus"
  />
</template>
