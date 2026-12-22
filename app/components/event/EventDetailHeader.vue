<script setup lang="ts">
import type { EventResponse } from '~~/shared/types/events'
import { deadlineUrgency, isDeadlineExpired } from '~~/shared/utils/deadlines'
import { ageClassSortIndex, disciplineSortIndex, ladvDisciplineLabel } from '~~/shared/utils/ladv-labels'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'

const props = defineProps<{ event: EventResponse }>()

// Für die Kopfleiste: Sie zeigt den Namen, sobald dieses Element weggescrollt ist.
const titleElement = useTemplateRef<HTMLElement>('title')
defineExpose({ titleElement })

const eventDate = computed(() => toDate(props.event.date))
const weekday = computed(() =>
  eventDate.value?.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '') ?? null,
)
const day = computed(() =>
  eventDate.value?.toLocaleDateString('de-DE', { day: '2-digit' }) ?? null,
)
const month = computed(() =>
  eventDate.value?.toLocaleDateString('de-DE', { month: 'short' }).replace('.', '') ?? null,
)

const startTime = computed(() => props.event.startTime ?? null)

const endTime = computed(() => {
  if (!props.event.startTime || !props.event.duration) return null
  const [h, m] = props.event.startTime.split(':').map(Number)
  const totalMinutes = h! * 60 + m! + props.event.duration
  const endH = Math.floor(totalMinutes / 60) % 24
  const endM = totalMinutes % 60
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`
})

const durationDisplay = computed(() => {
  const d = props.event.duration
  if (!d) return null
  const h = Math.floor(d / 60)
  const min = d % 60
  if (h > 0 && min > 0) return `${h}h ${min}min`
  if (h > 0) return `${h}h`
  return `${min}min`
})

const deadlineDate = computed(() => toDate(props.event.registrationDeadline))
const deadlineExpired = computed(() => isDeadlineExpired(props.event.registrationDeadline))
const deadlineSoon = computed(() => deadlineUrgency(props.event.registrationDeadline ?? null) === 'soon')
const showDeadline = computed(() =>
  eventTypeCapabilities[props.event.type].showsRegistrationDeadline && !!deadlineDate.value,
)
const isCancelled = computed(() => !!props.event.cancelledAt)

const locationDisplay = computed(() => props.event.location ?? null)

const locationMapsUrl = computed(() => {
  if (!props.event.location) return null
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(props.event.location)}`
})

// LADV Org-Infos
const veranstalter = computed(() => props.event.ladvData?.veranstalter ?? null)
const ausrichter = computed(() => {
  const a = props.event.ladvData?.ausrichter
  return a && a !== veranstalter.value ? a : null
})
const ladvBeschreibung = computed(() => props.event.ladvData?.beschreibung ?? null)
const attachements = computed(() => props.event.ladvData?.attachements ?? [])

/** LADV liefert Dateien direkt aus, wenn file=true gesetzt ist (statt eingebetteter Box). */
function ladvAttachmentHref(url: string): string {
  try {
    const u = new URL(url)
    u.searchParams.set('file', 'true')
    return u.toString()
  }
  catch {
    const sep = url.includes('?') ? '&' : '?'
    return `${url}${sep}file=true`
  }
}
const hasLadvSidebar = computed(() =>
  !!(veranstalter.value || ausrichter.value || ladvBeschreibung.value || disciplineGroups.value.length || attachements.value.length),
)

// Wettbewerbe (gruppiert nach Disziplin)
const disciplineGroups = computed(() => {
  const groups = new Map<string, string[]>()
  for (const w of props.event.ladvData?.wettbewerbe ?? []) {
    const key = w.disziplinNew
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(w.klasseNew)
  }
  return [...groups.entries()]
    .map(([code, akCodes]) => ({
      code,
      label: ladvDisciplineLabel(code),
      akCodes: [...akCodes].sort((a, b) => ageClassSortIndex(a) - ageClassSortIndex(b)),
    }))
    .sort((a, b) => disciplineSortIndex(a.code) - disciplineSortIndex(b.code))
})

// Sheet: alle Wettbewerbe mit Altersklassen
const competitionsOpen = ref(false)
const openDisciplines = ref<string[]>([])
function isOpen(code: string) {
  return openDisciplines.value.includes(code)
}
function toggle(code: string) {
  if (isOpen(code)) {
    openDisciplines.value = openDisciplines.value.filter(c => c !== code)
  }
  else {
    openDisciplines.value.push(code)
  }
}
</script>

<template>
  <div class="">
    <!-- Zwei Spalten auf Desktop, eine auf Mobile -->
    <div
      class="grid grid-cols-1 gap-6"
      :class="hasLadvSidebar ? 'lg:grid-cols-[2fr_1fr]' : ''"
    >
      <!-- LINKE SPALTE: Kern-Infos -->
      <div class="flex items-start gap-4">
        <!-- Datum-Block -->
        <div
          v-if="eventDate"
          class="shrink-0 flex flex-col items-center w-10 pt-0.5"
        >
          <span
            v-if="weekday"
            class="text-xs text-muted uppercase tracking-wide leading-none"
          >{{ weekday }}</span>
          <span class="text-2xl font-bold text-highlighted leading-none mt-1.5 font-numeric">
            {{ day ?? '--' }}
          </span>
          <span
            v-if="month"
            class="text-xs text-primary uppercase tracking-wide leading-none mt-0.5"
          >{{ month }}</span>
          <span
            v-if="startTime"
            class="text-xs text-muted leading-none mt-1.5 font-numeric"
          >{{ startTime }}</span>
          <span
            v-if="endTime"
            class="text-xs text-muted leading-none font-numeric"
          >–{{ endTime }}</span>
          <span
            v-else-if="durationDisplay && !startTime"
            class="text-xs text-muted leading-none"
          >{{ durationDisplay }}</span>
        </div>

        <!-- Trennlinie -->
        <div class="w-px self-stretch bg-border shrink-0 my-1" />

        <!-- Inhalt -->
        <div class="flex-1 min-w-0">
          <!-- Gruppe A: Typ + Badges -->
          <div class="flex items-center gap-2 flex-wrap mb-1.5">
            <span class="flex items-center gap-1.5 text-xs text-muted">
              <UIcon
                :name="eventTypeIcons[event.type]"
                class="size-3.5 shrink-0"
              />
              {{ eventTypeLabels[event.type] }}
            </span>
            <UBadge
              v-if="event.isWrc"
              icon="i-ph-trophy"
              label="WRC"
              color="primary"
              variant="subtle"
              size="xs"
            />
            <UBadge
              v-if="isCancelled"
              label="Abgesagt"
              color="error"
              variant="subtle"
              size="xs"
            />
            <UBadge
              v-if="event.championshipType && event.championshipType !== 'none'"
              :label="eventChampionshipLabels[event.championshipType]"
              color="neutral"
              variant="subtle"
              size="xs"
            />
          </div>

          <!-- Name -->
          <h1
            ref="title"
            class="font-display text-2xl font-bold tracking-tight text-highlighted"
          >
            {{ event.name }}
          </h1>

          <!-- Meta-Zeile -->
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-base text-default mt-2">
            <EventPriorityBadge :priority="event.priority" />
            <a
              v-if="locationDisplay && locationMapsUrl"
              :href="locationMapsUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="flex items-center gap-1.5 text-primary transition-colors"
            >
              <UIcon
                name="i-ph-map-pin"
                class="size-4 shrink-0"
              />
              {{ locationDisplay }}
            </a>
            <span
              v-else-if="locationDisplay"
              class="flex items-center gap-1.5"
            >
              <UIcon
                name="i-ph-map-pin"
                class="size-4 text-muted shrink-0"
              />
              {{ locationDisplay }}
            </span>
            <span
              v-if="showDeadline"
              class="flex items-center gap-1.5"
              :class="deadlineExpired ? 'text-error' : deadlineSoon ? 'text-warning' : ''"
            >
              <UIcon
                name="i-ph-clock"
                class="size-4 shrink-0"
                :class="deadlineExpired || deadlineSoon ? '' : 'text-muted'"
              />
              Meldeschluss {{ formatDate(deadlineDate) }}
              <span v-if="deadlineExpired">(abgelaufen)</span>
            </span>
            <span
              v-if="event.raceType"
              class="flex items-center gap-1.5"
            >
              <UIcon
                name="i-ph-flag"
                class="size-4 text-muted shrink-0"
              />
              {{ eventRaceTypeLabels[event.raceType] }}
            </span>
            <a
              v-if="event.ladvData?.url || event.announcementLink"
              :href="event.ladvData?.url ?? event.announcementLink ?? ''"
              target="_blank"
              rel="noopener noreferrer"
              class="flex items-center gap-1 text-primary hover:opacity-80 transition-opacity"
            >
              <UIcon
                name="i-ph-arrow-up-right-bold"
                class="size-3.5 shrink-0"
              />
              {{ event.ladvData?.url ? 'Zu LADV' : 'Ausschreibung' }}
            </a>
          </div>

          <!-- Beschreibung -->
          <p
            v-if="event.description"
            class="mt-3 text-base text-default leading-relaxed"
          >
            {{ event.description }}
          </p>

          <!-- Erstellt von -->
          <p
            v-if="'createdByName' in event && event.createdByName"
            class="flex items-center gap-1.5 mt-3 text-xs text-muted"
          >
            <UIcon
              name="i-ph-user"
              class="size-3.5 shrink-0"
            />
            Erstellt von {{ event.createdByName }}
          </p>

          <!-- LADV-Sidebar-Inhalt auf Mobile -->
          <div
            v-if="hasLadvSidebar"
            class="lg:hidden mt-5 space-y-4"
          >
            <!-- Org-Infos -->
            <div
              v-if="veranstalter || ausrichter"
              class="flex flex-wrap gap-x-6 gap-y-2"
            >
              <div v-if="veranstalter">
                <p class="text-xs text-muted mb-0.5">
                  Veranstalter
                </p>
                <p class="text-base text-highlighted">
                  {{ veranstalter }}
                </p>
              </div>
              <div v-if="ausrichter">
                <p class="text-xs text-muted mb-0.5">
                  Ausrichter
                </p>
                <p class="text-base text-highlighted">
                  {{ ausrichter }}
                </p>
              </div>
            </div>

            <!-- LADV-Beschreibung -->
            <div v-if="ladvBeschreibung">
              <p class="text-xs text-muted mb-0.5">
                LADV-Beschreibung
              </p>
              <p class="text-base text-default leading-relaxed">
                {{ ladvBeschreibung }}
              </p>
            </div>

            <!-- Wettbewerbe: kompakte Chips -->
            <div v-if="disciplineGroups.length">
              <p class="text-xs text-muted mb-2">
                Wettbewerbe
              </p>
              <div class="flex flex-wrap gap-1.5">
                <UBadge
                  v-for="group in disciplineGroups"
                  :key="group.code"
                  :label="group.label"
                  color="neutral"
                  variant="subtle"
                />
              </div>
              <UButton
                variant="ghost"
                color="neutral"
                size="xs"
                trailing-icon="i-ph-arrow-right"
                class="mt-2 -ml-1"
                @click="competitionsOpen = true"
              >
                Alle Wettbewerbe & Altersklassen
              </UButton>
            </div>

            <!-- Dokumente -->
            <div
              v-if="attachements.length"
              class="flex flex-col gap-1"
            >
              <a
                v-for="att in attachements"
                :key="att.url"
                :href="ladvAttachmentHref(att.url)"
                target="_blank"
                rel="noopener noreferrer"
                class="flex items-center gap-1.5 text-sm text-default hover:text-primary transition-colors"
              >
                <UIcon
                  :name="att.extension === '.pdf' ? 'i-ph-file-pdf' : 'i-ph-file'"
                  class="size-4 shrink-0 text-muted"
                />
                {{ att.name }}
              </a>
            </div>
          </div>
        </div>
      </div>

      <!-- RECHTE SPALTE: LADV-Details (nur Desktop) -->
      <div
        v-if="hasLadvSidebar"
        class="hidden lg:block min-w-0 space-y-4"
      >
        <!-- Org-Infos -->
        <div
          v-if="veranstalter || ausrichter"
          class="space-y-3"
        >
          <div v-if="veranstalter">
            <p class="text-xs text-muted mb-0.5">
              Veranstalter
            </p>
            <p class="text-base text-highlighted">
              {{ veranstalter }}
            </p>
          </div>
          <div v-if="ausrichter">
            <p class="text-xs text-muted mb-0.5">
              Ausrichter
            </p>
            <p class="text-base text-highlighted">
              {{ ausrichter }}
            </p>
          </div>
        </div>

        <!-- LADV-Beschreibung -->
        <div v-if="ladvBeschreibung">
          <p class="text-xs text-muted mb-0.5">
            LADV-Beschreibung
          </p>
          <p class="text-base text-default leading-relaxed">
            {{ ladvBeschreibung }}
          </p>
        </div>

        <!-- Wettbewerbe: kompakte Chips -->
        <div v-if="disciplineGroups.length">
          <p class="text-xs text-muted mb-2">
            Wettbewerbe
          </p>
          <div class="flex flex-wrap gap-1.5">
            <UBadge
              v-for="group in disciplineGroups"
              :key="group.code"
              :label="group.label"
              color="neutral"
              variant="subtle"
            />
          </div>
          <UButton
            variant="ghost"
            color="neutral"
            size="xs"
            trailing-icon="i-ph-arrow-right"
            class="mt-2 -ml-1"
            @click="competitionsOpen = true"
          >
            Alle Wettbewerbe & Altersklassen
          </UButton>
        </div>

        <!-- Dokumente -->
        <div
          v-if="attachements.length"
          class="flex flex-col gap-1"
        >
          <a
            v-for="att in attachements"
            :key="att.url"
            :href="ladvAttachmentHref(att.url)"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center gap-1.5 text-sm text-default hover:text-primary transition-colors"
          >
            <UIcon
              :name="att.extension === '.pdf' ? 'i-ph-file-pdf' : 'i-ph-file'"
              class="size-4 shrink-0 text-muted"
            />
            {{ att.name }}
          </a>
        </div>
      </div>
    </div>

    <!-- Sheet: vollständige Wettbewerb-Details -->
    <AppSheet
      v-model:open="competitionsOpen"
      title="Wettbewerbe"
    >
      <div class="divide-y divide-default">
        <div
          v-for="group in disciplineGroups"
          :key="group.code"
        >
          <button
            type="button"
            :aria-expanded="isOpen(group.code)"
            class="w-full flex items-center justify-between gap-3 min-h-12 py-3 text-left hover:bg-accented/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            @click="toggle(group.code)"
          >
            <span class="text-base font-medium text-highlighted">{{ group.label }}</span>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-sm text-muted">{{ group.akCodes.length }} AK</span>
              <UIcon
                name="i-ph-caret-down"
                class="size-4 text-muted transition-transform duration-200 ease-out motion-reduce:transition-none"
                :class="isOpen(group.code) ? 'rotate-180' : ''"
              />
            </div>
          </button>
          <div
            class="grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none"
            :style="{ gridTemplateRows: isOpen(group.code) ? '1fr' : '0fr' }"
          >
            <div class="overflow-hidden">
              <div class="pb-3 flex flex-wrap gap-1.5">
                <LadvBadge
                  v-for="ak in group.akCodes"
                  :key="ak"
                  :age-class="ak"
                  variant="subtle"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppSheet>
  </div>
</template>
