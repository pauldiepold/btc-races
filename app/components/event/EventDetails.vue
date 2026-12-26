<script setup lang="ts">
import type { ViewableEvent } from '~~/shared/types/events'
import { competitionsByDiscipline } from '~~/shared/utils/registration/discipline-selection'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import { ladvAttachmentHref } from '~~/shared/utils/ladv/ladv'
import { eventCategoryLabels } from '~~/shared/utils/registration/registration'

/** Abschnitt „Details“: alles aus der Ausschreibung und wer das Event angelegt hat. */
const props = defineProps<{ event: ViewableEvent }>()

const headingId = useId()

interface Fact { label: string, value: string }

const veranstalter = computed(() => props.event.ladvData?.veranstalter || null)
const ausrichter = computed(() => {
  const name = props.event.ladvData?.ausrichter
  return name && name !== veranstalter.value ? name : null
})
const beschreibung = computed(() => props.event.ladvData?.beschreibung || null)
const documents = computed(() => props.event.ladvData?.attachements ?? [])
const ladvLinks = computed(() => props.event.ladvData?.links ?? [])
const createdBy = computed(() => 'createdByName' in props.event ? props.event.createdByName : null)

const link = computed(() => {
  const ladvUrl = props.event.ladvData?.url
  if (ladvUrl) return { title: 'Zu LADV', to: ladvUrl }
  const { announcementLink } = props.event
  return announcementLink ? { title: 'Ausschreibung', to: announcementLink } : null
})

const competitions = computed(() => competitionsByDiscipline(props.event.ladvData?.wettbewerbe ?? []))

// Geschützte Leerzeichen, damit „5.000 m“ nicht umbricht.
const disciplineList = computed(() =>
  competitions.value.map(group => group.label.replaceAll(' ', '\u00A0')).join(', '),
)

// Wiederholt mit Absicht die Zeile über dem Titel, hier mit Label und ausgeschrieben.
const isCompetition = computed(() => eventTypeCapabilities[props.event.type].category === 'competition')
const competitionFacts = computed<Fact[]>(() => {
  if (!isCompetition.value) return []
  const { type, priority, raceType, championshipType } = props.event
  return toFacts({
    Priorität: priority,
    Art: [eventCategoryLabels.competition, eventTypeCapabilities[type].hasLadvStandManagement && 'LADV'].filter(Boolean).join(' · '),
    Untergrund: raceType && eventRaceTypeLabels[raceType],
    Meisterschaft: championshipType && eventChampionshipNames[championshipType],
  })
})
const isWrc = computed(() => isCompetition.value && !!props.event.isWrc)
const peopleFacts = computed(() => toFacts({
  'Veranstalter': veranstalter.value,
  'Ausrichter': ausrichter.value,
  'Erstellt von': createdBy.value,
}))

function toFacts(values: Record<string, string | null | undefined>): Fact[] {
  return Object.entries(values).flatMap(([label, value]) => value ? [{ label, value }] : [])
}

const hasLinks = computed(() => !!(competitions.value.length || documents.value.length || ladvLinks.value.length || link.value))
const hasFacts = computed(() => !!(
  beschreibung.value || competitionFacts.value.length || isWrc.value || peopleFacts.value.length
))

// Sheet: alle Wettbewerbe mit Altersklassen
const competitionsOpen = ref(false)
const openDisciplines = ref<string[]>([])
function isOpen(discipline: string) {
  return openDisciplines.value.includes(discipline)
}
function toggle(discipline: string) {
  if (isOpen(discipline)) {
    openDisciplines.value = openDisciplines.value.filter(d => d !== discipline)
  }
  else {
    openDisciplines.value.push(discipline)
  }
}
</script>

<template>
  <section
    v-if="hasLinks || hasFacts"
    :aria-labelledby="headingId"
  >
    <h2
      :id="headingId"
      class="px-4 pb-2 text-[22px] leading-[1.35] font-bold tracking-[-0.02em]"
    >
      Details
    </h2>
    <AppListRow
      v-if="competitions.length"
      light
      icon="i-ph-list-bullets"
      title="Alle Wettbewerbe"
      :description="disciplineList"
      aria-haspopup="dialog"
      @click="competitionsOpen = true"
    />
    <AppListRow
      v-for="file in documents"
      :key="file.url"
      light
      icon="i-ph-file-text"
      :title="file.name"
      :to="ladvAttachmentHref(file.url)"
      external
    />
    <AppListRow
      v-for="ladvLink in ladvLinks"
      :key="ladvLink.url"
      light
      icon="i-ph-link"
      :title="ladvLink.name"
      :to="ladvLink.url"
      external
    />
    <AppListRow
      v-if="link"
      light
      icon="i-ph-link"
      :title="link.title"
      :to="link.to"
      external
    />

    <div
      v-if="hasLinks && hasFacts"
      class="mx-4 my-2 border-t border-accented"
    />

    <div
      v-if="beschreibung"
      class="px-4 py-1.5 text-[15px] leading-[22px]"
    >
      <p class="text-muted">
        LADV-Beschreibung
      </p>
      <p class="text-pretty wrap-anywhere">
        {{ beschreibung }}
      </p>
    </div>
    <dl v-if="competitionFacts.length">
      <div
        v-for="fact in competitionFacts"
        :key="fact.label"
        class="flex gap-3 px-4 py-1.5 text-[15px] leading-[22px]"
      >
        <dt class="w-26 shrink-0 text-muted">
          {{ fact.label }}
        </dt>
        <dd class="min-w-0 flex-1 wrap-anywhere">
          {{ fact.value }}
        </dd>
      </div>
    </dl>
    <p
      v-if="isWrc"
      class="px-4 py-1.5 text-[15px] leading-[22px]"
    >
      World Rankings Competition (WRC)
    </p>
    <dl v-if="peopleFacts.length">
      <div
        v-for="fact in peopleFacts"
        :key="fact.label"
        class="flex gap-3 px-4 py-1.5 text-[15px] leading-[22px]"
      >
        <dt class="w-26 shrink-0 text-muted">
          {{ fact.label }}
        </dt>
        <dd class="min-w-0 flex-1 wrap-anywhere">
          {{ fact.value }}
        </dd>
      </div>
    </dl>

    <AppSheet
      v-model:open="competitionsOpen"
      title="Wettbewerbe"
    >
      <div class="divide-y divide-accented">
        <div
          v-for="group in competitions"
          :key="group.discipline"
        >
          <button
            type="button"
            :aria-expanded="isOpen(group.discipline)"
            class="w-full flex items-center justify-between gap-3 min-h-12 py-3 text-left hover:bg-accented/50 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            @click="toggle(group.discipline)"
          >
            <span class="text-base font-medium text-highlighted">{{ group.label }}</span>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-sm text-muted">{{ group.ageClasses.length }} AK</span>
              <UIcon
                name="i-ph-caret-down"
                class="size-4 text-muted transition-transform duration-200 ease-out motion-reduce:transition-none"
                :class="isOpen(group.discipline) ? 'rotate-180' : ''"
              />
            </div>
          </button>
          <div
            class="grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none"
            :style="{ gridTemplateRows: isOpen(group.discipline) ? '1fr' : '0fr' }"
          >
            <!-- Zugeklappt nur auf Höhe 0: `inert` nimmt den Inhalt auch Screenreadern. -->
            <div
              class="overflow-hidden"
              :inert="!isOpen(group.discipline)"
            >
              <div class="pb-3 flex flex-wrap gap-1.5">
                <LadvBadge
                  v-for="ak in group.ageClasses"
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
  </section>
</template>
