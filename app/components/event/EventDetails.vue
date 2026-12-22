<script setup lang="ts">
import type { EventResponse } from '~~/shared/types/events'
import { ageClassSortIndex, disciplineSortIndex, ladvDisciplineLabel } from '~~/shared/utils/ladv-labels'

/** Abschnitt „Details“: alles aus der Ausschreibung und wer das Event angelegt hat. */
const props = defineProps<{ event: EventResponse }>()

const veranstalter = computed(() => props.event.ladvData?.veranstalter || null)
const ausrichter = computed(() => {
  const name = props.event.ladvData?.ausrichter
  return name && name !== veranstalter.value ? name : null
})
const beschreibung = computed(() => props.event.ladvData?.beschreibung || null)
const documents = computed(() => props.event.ladvData?.attachements ?? [])
const createdBy = computed(() => 'createdByName' in props.event ? props.event.createdByName : null)

const link = computed(() => {
  const ladvUrl = props.event.ladvData?.url
  if (ladvUrl) return { title: 'Zu LADV', to: ladvUrl }
  const { announcementLink } = props.event
  return announcementLink ? { title: 'Ausschreibung', to: announcementLink } : null
})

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

// Geschützte Leerzeichen, damit „5.000 m“ nicht umbricht.
const disciplineList = computed(() =>
  disciplineGroups.value.map(group => group.label.replaceAll(' ', '\u00A0')).join(', '),
)

const hasDetails = computed(() => !!(
  disciplineGroups.value.length || veranstalter.value || ausrichter.value || beschreibung.value
  || documents.value.length || link.value || createdBy.value
))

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
  <section v-if="hasDetails">
    <h2 class="px-4 pb-2.5 leading-[1.35]">
      Details
    </h2>
    <div class="divide-y divide-default border-y border-default">
      <AppListRow
        v-if="disciplineGroups.length"
        title="Alle Wettbewerbe"
        :description="disciplineList"
        @click="competitionsOpen = true"
      />
      <AppListRow
        v-if="veranstalter"
        label="Veranstalter"
        :title="veranstalter"
      />
      <AppListRow
        v-if="ausrichter"
        label="Ausrichter"
        :title="ausrichter"
      />
      <div
        v-if="beschreibung"
        class="px-4 py-3"
      >
        <p class="text-sm text-muted">
          LADV-Beschreibung
        </p>
        <p class="text-pretty wrap-anywhere">
          {{ beschreibung }}
        </p>
      </div>
      <AppListRow
        v-for="file in documents"
        :key="file.url"
        label="Dokument"
        :title="file.name"
        :to="ladvAttachmentHref(file.url)"
        external
      />
      <AppListRow
        v-if="link"
        :title="link.title"
        :to="link.to"
        external
      />
      <AppListRow
        v-if="createdBy"
        label="Erstellt von"
        :title="createdBy"
      />
    </div>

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
  </section>
</template>
