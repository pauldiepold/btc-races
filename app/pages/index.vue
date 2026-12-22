<script setup lang="ts">
import type { EventListItem, EventListPublicItem } from '~~/shared/types/events'
import type { ThreadListItem } from '~~/shared/types/threads'

const { loggedIn } = useUserSession()

defineOgImage('Default', { title: 'Events - Berlin Track Club' }, [
  { key: 'og', width: 1200, height: 630 },
  { key: 'whatsapp', width: 600, height: 600 },
])

useHead(() => ({
  title: `Events | Berlin Track Club`,
}))

const categoryFilter = ref<string | undefined>(undefined)
const timeRange = ref('upcoming')
const searchQuery = ref('')
const raceTypeFilter = ref<'track' | 'road' | 'trail' | undefined>(undefined)
const championshipFilter = ref<'bbm' | 'ndm' | 'dm' | undefined>(undefined)
const priorityFilter = ref<'A' | 'B' | 'C' | undefined>(undefined)
const wrcFilter = ref(false)
const disciplineFilter = ref<string | undefined>(undefined)
const ageClassFilter = ref<string | undefined>(undefined)

const { data: events, status } = await useFetch<EventListItem[] | EventListPublicItem[]>('/api/events', {
  key: EVENT_LIST_KEY,
  query: computed(() => ({
    category: categoryFilter.value || undefined,
    timeRange: timeRange.value,
  })),
})

// „Neue Beiträge“: nur eingeloggt laden; Event-Threads nur mit Kommentaren.
const { data: recentThreads } = await useFetch<ThreadListItem[]>('/api/threads', {
  query: { limit: 3, excludeEmptyEventThreads: true },
  immediate: loggedIn.value,
  watch: false,
})
const showRecentThreads = computed(() => loggedIn.value && (recentThreads.value?.length ?? 0) > 0)

const hasRaceTypeEvents = computed(() => (events.value ?? []).some(e => e.raceType))
const hasChampionshipEvents = computed(() => (events.value ?? []).some(e => e.championshipType && e.championshipType !== 'none'))
const hasPriorityEvents = computed(() => (events.value ?? []).some(e => e.priority))
const hasWrcEvents = computed(() => (events.value ?? []).some(e => e.isWrc))

const availableDisciplines = computed(() => {
  const all = new Set<string>()
  for (const e of (events.value ?? [])) {
    for (const d of e.disciplines) all.add(d)
  }
  return [...all].filter(isRunningDiscipline).sort((a, b) => disciplineSortIndex(a) - disciplineSortIndex(b))
})

const availableAgeClasses = computed(() => {
  const all = new Set<string>()
  for (const e of (events.value ?? [])) {
    for (const ak of e.ageClasses) all.add(ak)
  }
  return [...all].filter(ak => !ladvAgeClassLabel(ak).includes('Kinder')).sort((a, b) => ageClassSortIndex(a) - ageClassSortIndex(b))
})

const filteredEvents = computed(() => {
  return (events.value ?? []).filter((e) => {
    if (raceTypeFilter.value && e.raceType !== raceTypeFilter.value) return false
    if (championshipFilter.value && e.championshipType !== championshipFilter.value) return false
    if (priorityFilter.value && e.priority !== priorityFilter.value) return false
    if (wrcFilter.value && !e.isWrc) return false
    if (disciplineFilter.value && !e.disciplines.includes(disciplineFilter.value)) return false
    if (ageClassFilter.value && !e.ageClasses.includes(ageClassFilter.value)) return false
    if (searchQuery.value) {
      const q = searchQuery.value.toLowerCase()
      return (
        e.name.toLowerCase().includes(q)
        || e.location?.toLowerCase().includes(q)
        || e.description?.toLowerCase().includes(q)
      )
    }
    return true
  })
})

const pageTitle = computed(() => {
  if (timeRange.value === 'past') return 'Vergangene Events'
  if (timeRange.value === 'all') return 'Alle Events'
  return 'Kommende Events'
})

const steps = [
  {
    number: '01',
    title: 'Event auswählen',
    description: 'Stöbere durch die anstehenden Wettkämpfe.',
  },
  {
    number: '02',
    title: 'Anmelden',
    description: 'Deine Anmeldung zu meldepflichtigen Wettkämpfen landet direkt bei den Coaches.',
  },
  {
    number: '03',
    title: 'Starten',
    description: 'Die Coaches kümmern sich um die LADV-Meldung und du wirst per E-Mail informiert.',
  },
]
</script>

<template>
  <UContainer class="py-10 lg:py-14">
    <div class="flex flex-col gap-14 lg:flex-row lg:gap-16 lg:items-start">
      <!-- ── Events (Hauptinhalt) ──────────────────────────────────── -->
      <div class="flex-1 min-w-0">
        <!-- Neue Beiträge (nur eingeloggt, entfällt bei leerer Liste) -->
        <section
          v-if="showRecentThreads"
          class="mb-8"
        >
          <div class="flex items-baseline justify-between mb-2">
            <h2 class="text-xs font-medium text-muted uppercase tracking-widest">
              Neue Beiträge
            </h2>
            <NuxtLink
              to="/beitraege"
              class="text-sm text-primary hover:underline"
            >
              Alle →
            </NuxtLink>
          </div>
          <div class="border-y border-default py-1">
            <ThreadsThreadListEntry
              v-for="thread in recentThreads"
              :key="thread.id"
              :thread
              compact
            />
          </div>
        </section>

        <!-- Abschnittsheader -->
        <div class="mb-6">
          <p class="text-xs font-medium text-muted uppercase tracking-widest mb-2">
            Berlin Track Club
          </p>
          <h1 class="text-3xl font-bold tracking-tight text-highlighted">
            {{ pageTitle }}
          </h1>
        </div>

        <!-- Filter-Zeile -->
        <EventListFilter
          v-model:search-query="searchQuery"
          v-model:time-range="timeRange"
          v-model:category-filter="categoryFilter"
          v-model:race-type-filter="raceTypeFilter"
          v-model:championship-filter="championshipFilter"
          v-model:priority-filter="priorityFilter"
          v-model:wrc-filter="wrcFilter"
          v-model:discipline-filter="disciplineFilter"
          v-model:age-class-filter="ageClassFilter"
          :has-race-type-events="hasRaceTypeEvents"
          :has-championship-events="hasChampionshipEvents"
          :has-priority-events="hasPriorityEvents"
          :has-wrc-events="hasWrcEvents"
          :available-disciplines="availableDisciplines"
          :available-age-classes="availableAgeClasses"
          :public-mode="!loggedIn"
        />

        <!-- Lade-Zustand -->
        <div
          v-if="status === 'pending'"
          class="space-y-2"
        >
          <div
            v-for="i in 5"
            :key="i"
            class="flex items-center gap-4 px-4 py-4 rounded-[--ui-radius] border border-default bg-muted"
          >
            <div class="shrink-0 flex flex-col items-center w-10 gap-1">
              <USkeleton class="h-5 w-7" />
              <USkeleton class="h-3 w-8" />
            </div>
            <div class="w-px h-9 bg-border shrink-0" />
            <div class="flex-1 min-w-0 space-y-2">
              <USkeleton class="h-4 w-56" />
              <USkeleton class="h-3 w-32" />
            </div>
            <div class="shrink-0 hidden sm:flex items-center gap-3">
              <USkeleton class="h-5 w-16 rounded-full" />
              <USkeleton class="h-8 w-20 rounded-[--ui-radius]" />
            </div>
          </div>
        </div>

        <!-- Leer-Zustand -->
        <div
          v-else-if="filteredEvents.length === 0"
          class="py-16 text-center text-muted"
        >
          <UIcon
            name="i-ph-calendar-x"
            class="size-10 mb-3 mx-auto opacity-40"
          />
          <p>Keine Events gefunden</p>
        </div>

        <!-- Event-Liste -->
        <div
          v-else
          class="space-y-2"
        >
          <EventCard
            v-for="event in filteredEvents"
            :key="event.id"
            :event="event"
          />
        </div>
      </div>

      <!-- ── Sidebar: Erklärung ────────────────────────────────────── -->
      <aside class="lg:w-64 xl:w-72 lg:shrink-0 lg:sticky lg:top-[calc(var(--ui-header-height)+2rem)]">
        <!-- Login-CTA für Gäste -->
        <div
          v-if="!loggedIn"
          class="pb-6 mb-6 border-b border-default space-y-3"
        >
          <p class="text-xs font-medium text-muted uppercase tracking-widest">
            Mitglieder-Bereich
          </p>
          <h2 class="font-display font-semibold text-xl text-highlighted">
            Jetzt einloggen
          </h2>
          <p class="text-sm text-muted leading-relaxed">
            Als BTC-Mitglied kannst du dich direkt zu Wettkämpfen anmelden — die Coaches übernehmen die Einschreibung.
          </p>
          <UButton
            to="/login"
            color="primary"
            block
          >
            Zum Login
          </UButton>
        </div>

        <div class="pb-5 mb-6 border-b border-default">
          <p class="text-xs font-medium text-muted uppercase tracking-widest mb-2">
            So funktioniert's
          </p>
          <h2 class="font-display font-semibold text-xl text-highlighted">
            In drei Schritten zum Start
          </h2>
        </div>

        <ol class="space-y-7">
          <li
            v-for="step in steps"
            :key="step.number"
            class="flex gap-4"
          >
            <span class="font-display font-bold text-2xl text-primary leading-none shrink-0 tabular-nums w-8">
              {{ step.number }}
            </span>
            <div>
              <p class="font-semibold text-sm text-highlighted mb-1">
                {{ step.title }}
              </p>
              <p class="text-sm text-muted leading-relaxed">
                {{ step.description }}
              </p>
            </div>
          </li>
        </ol>

        <div class="mt-8 pt-6 border-t border-default space-y-3">
          <p class="text-sm text-muted">
            Fragen oder Probleme?
          </p>
          <UButton
            to="https://app.campai.com/pt/9a0cd/rooms/room/68824da1b5ee20b6a537866d/channel"
            target="_blank"
            rel="noopener noreferrer"
            color="neutral"
            variant="outline"
            size="sm"
            trailing-icon="i-ph-arrow-up-right-bold"
            block
          >
            Campai
          </UButton>
        </div>
      </aside>
    </div>
  </UContainer>
</template>
