<script setup lang="ts">
import type { FixedLocation, LocationSuggestion } from '~~/shared/types/locations'
import { counted } from '~~/shared/utils/counted'

definePageMeta({ title: 'Orte', layout: 'subpage' })

useHead({ title: 'Orte | Berlin Track Club' })

const back = useBackLink({ to: '/profil', label: 'Profil' })
const id = useId()

const STALE_TITLE = 'Orte konnten nicht aktualisiert werden'
const places = useFixedLocations({ staleTitle: STALE_TITLE })
const suggested = useCachedList<LocationSuggestion[]>({
  key: 'location-suggestions',
  url: '/api/admin/locations/suggestions',
  staleTitle: STALE_TITLE,
})
const locations = places.locations
const suggestions = suggested.data

const isLoaded = computed(() => !!locations.value && !!suggestions.value)
const failed = computed(() => !isLoaded.value && [places.status.value, suggested.status.value].includes('error'))

const reload = () => Promise.all([places.update(), suggested.update()])

// ─── Sheet ────────────────────────────────────────────────────────────────────
/** Was das Sheet zeigt, ohne beides ein neuer Ort. `count` hängt es bei jedem Öffnen frisch ein. */
const selected = shallowRef<{ count: number, location?: FixedLocation, suggestion?: LocationSuggestion } | null>(null)
const sheetOpen = ref(false)

async function openSheet(event: MouseEvent, item: { location?: FixedLocation, suggestion?: LocationSuggestion } = {}) {
  opener = event.currentTarget as HTMLElement
  shownRows = rows()
  selected.value = { ...item, count: (selected.value?.count ?? 0) + 1 }
  // Das Sheet erst für diesen Ort einhängen, dann öffnen.
  await nextTick()
  sheetOpen.value = true
}

// ─── Fokus ────────────────────────────────────────────────────────────────────
const topBar = useTemplateRef('topBar')
const content = useTemplateRef<HTMLElement>('content')
let opener: HTMLElement | null = null
/** Reihenfolge der Zeilen beim Antippen. */
let shownRows: HTMLElement[] = []

const rows = () => [...content.value?.querySelectorAll<HTMLElement>('[data-location-row]') ?? []]

/** Das Bedienelement selbst. Ist es weg, die nächste Zeile, sonst der Titel. */
function focusTarget(element: HTMLElement | null, order: HTMLElement[]) {
  if (element?.isConnected) return element
  const following = element ? order.slice(order.indexOf(element) + 1) : []
  return following.find(row => row.isConnected) ?? topBar.value?.focusTarget()
}

const returnFocus = () => focusTarget(opener, shownRows)

// Schließt man das Sheet, während es noch speichert, liegt der Fokus schon wieder auf der Zeile,
// wenn sie verschwindet.
watch([locations, suggestions], async () => {
  const focused = document.activeElement
  if (!(focused instanceof HTMLElement) || !content.value?.contains(focused)) return
  const order = rows()
  await nextTick()
  if (document.activeElement === document.body) focusTarget(focused, order)?.focus({ preventScroll: true })
})

await Promise.all([places.loaded, suggested.loaded])
</script>

<template>
  <div>
    <AppTopBar
      ref="topBar"
      title="Orte"
      large-title
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    >
      <template #actions>
        <AppTopBarButton
          icon="i-ph-plus"
          label="Neuer Ort"
          primary
          aria-haspopup="dialog"
          @click="openSheet"
        />
      </template>
    </AppTopBar>

    <!-- Den Leerraum für Navigation und sicheren Rand bringt app.vue mit. -->
    <div
      ref="content"
      class="mx-auto w-full max-w-(--app-column-width) lg:pb-14"
    >
      <AppEmptyState
        v-if="failed"
        role="alert"
        icon="i-ph-wifi-slash"
        title="Orte konnten nicht geladen werden"
        description="Prüfe deine Verbindung und versuche es noch einmal."
      >
        <UButton
          label="Erneut versuchen"
          class="h-11 px-4 text-base font-bold"
          @click="reload()"
        />
      </AppEmptyState>

      <!-- Ändern sich Höhen, `LocationListSkeleton` nachziehen. -->
      <template v-else-if="locations && suggestions">
        <section
          v-if="locations.length"
          aria-label="Orte"
        >
          <p class="px-4 pt-3 pb-3 text-sm leading-5 text-muted lg:pt-1">
            Diese Orte stehen zur Auswahl, wenn jemand ein Event erstellt.
          </p>
          <div class="divide-y divide-accented border-y border-accented">
            <AppListRow
              v-for="location in locations"
              :key="location.id"
              data-location-row
              :title="location.name"
              :description="location.address ?? undefined"
              aria-haspopup="dialog"
              @click="openSheet($event, { location })"
            />
          </div>
          <!-- Am Desktop zeigt die Kopfleiste mit großem Titel keine Aktionen. -->
          <UButton
            icon="i-ph-plus"
            label="Neuer Ort"
            aria-haspopup="dialog"
            class="mt-4 ml-4 h-11 px-4 text-base font-bold max-lg:hidden"
            @click="openSheet"
          />
        </section>
        <AppEmptyState
          v-else
          accent
          icon="i-ph-map-pin"
          title="Noch keine Orte"
          description="Lege die Orte an, an denen ihr euch oft trefft. Dann muss sie beim Erstellen eines Events niemand mehr tippen."
        >
          <UButton
            label="Neuer Ort"
            aria-haspopup="dialog"
            class="h-11 px-4 text-base font-bold"
            @click="openSheet"
          />
        </AppEmptyState>

        <section
          v-if="suggestions.length"
          :aria-labelledby="`${id}-suggestions`"
          class="mt-6.5"
        >
          <h2
            :id="`${id}-suggestions`"
            class="px-4 pb-0.5 text-sm leading-5 tracking-normal text-muted"
          >
            Vorschläge
          </h2>
          <p class="px-4 pb-3 text-sm text-muted">
            Diese Orte wurden schon mehrfach eingetippt.
          </p>
          <div class="divide-y divide-accented border-y border-accented">
            <AppListRow
              v-for="suggestion in suggestions"
              :key="suggestion.name"
              data-location-row
              :title="suggestion.name"
              :description="counted(suggestion.eventCount, 'Event', 'Events')"
              aria-haspopup="dialog"
              :chevron="false"
              @click="openSheet($event, { suggestion })"
            >
              <template #trailing>
                <span class="shrink-0 text-sm font-semibold text-muted">Übernehmen</span>
              </template>
            </AppListRow>
          </div>
        </section>
      </template>

      <LocationListSkeleton v-else />
    </div>

    <LocationSheet
      v-if="selected"
      :key="selected.count"
      v-model:open="sheetOpen"
      :location="selected.location"
      :suggestion="selected.suggestion"
      :reload="reload"
      :return-focus="returnFocus"
    />
  </div>
</template>
