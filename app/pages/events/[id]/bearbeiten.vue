<script setup lang="ts">
import * as z from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { EventDetail } from '~~/shared/types/events'
import { detectLadvDiff, type LadvDiff } from '~~/shared/utils/ladv'
import { diffEventCoreFields, type EventCoreSnapshot } from '~~/shared/utils/diff-event-core-fields'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import { isSamePath } from '~~/shared/utils/back-link'
import { Time } from '@internationalized/date'

definePageMeta({ title: 'Event bearbeiten' })

const route = useRoute()
const router = useRouter()
const toast = useToast()
const id = route.params.id as string
const back = useBackLink({ to: `/${id}`, label: 'Zurück zum Event' })

const { data: event, status } = await useFetch<EventDetail>(`/api/events/${id}`, {
  onResponseError({ response }) {
    if (response.status === 404) {
      toast.add({ title: 'Event nicht gefunden', color: 'error' })
      navigateTo('/')
    }
  },
})

const { session } = useUserSession()

// Zugriffsschutz: nur Admin oder Ersteller
watchEffect(() => {
  if (status.value !== 'success' || !event.value) return
  const isAdmin = session.value?.user?.role === 'admin' || session.value?.user?.role === 'superuser'
  const isOwner = event.value.createdBy === session.value?.user?.id
  if (!isAdmin && !isOwner) {
    toast.add({ title: 'Kein Zugriff', description: 'Nur Admins oder der Ersteller können dieses Event bearbeiten.', color: 'error' })
    navigateTo(`/${id}`)
  }
})

const startTimeModel = computed({
  get: (): Time | null => {
    if (!state.startTime) return null
    const [h, m] = state.startTime.split(':').map(Number)
    return new Time(h, m)
  },
  set: (val: Time | null) => {
    state.startTime = val
      ? `${String(val.hour).padStart(2, '0')}:${String(val.minute).padStart(2, '0')}`
      : ''
  },
})

const caps = computed(() => event.value ? eventTypeCapabilities[event.value.type] : null)
const isLadvSource = computed(() => caps.value?.source === 'ladv')
const hasCompetitionMetadata = computed(() => caps.value?.hasCompetitionMetadata ?? false)
const isAdmin = computed(() => session.value?.user?.role === 'admin' || session.value?.user?.role === 'superuser')
/** Nur wer das Feld sieht, schickt es mit: Sonst überschriebe das Formular eine fremde Änderung oder scheiterte am Recht. */
const canEditPriority = computed(() => hasCompetitionMetadata.value && isAdmin.value)
const isSuperuser = computed(() => session.value?.user?.role === 'superuser')

const berlinFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function dateString(d: Date | string | null | undefined): string {
  if (!d) return ''
  if (typeof d === 'string') return d.slice(0, 10)
  return berlinFormatter.format(d)
}

const formSchema = z.object({
  name: z.string().min(1, 'Name ist erforderlich'),
  date: z.string().optional(),
  startTime: z.union([z.literal(''), z.string().regex(/^\d{2}:\d{2}$/, 'Format: HH:MM')]).optional(),
  durationHours: z.number().int().min(0).optional(),
  durationMinutes: z.number().int().min(0).max(55).optional(),
  location: z.string().optional(),
  description: z.string().optional(),
  registrationDeadline: z.string().optional(),
  announcementLink: z.union([z.literal(''), z.string().url('Bitte eine gültige URL eingeben')]).optional(),
  raceType: z.string().optional(),
  championshipType: z.string().optional(),
  priority: z.enum(['A', 'B', 'C']).optional(),
})

type FormSchema = z.output<typeof formSchema>

const state = reactive<FormSchema>({
  name: '',
  date: '',
  startTime: '',
  durationHours: undefined,
  durationMinutes: undefined,
  location: '',
  description: '',
  registrationDeadline: '',
  announcementLink: '',
  raceType: undefined,
  championshipType: undefined,
  priority: undefined,
})

const baselineCoreSnapshot = ref<EventCoreSnapshot | null>(null)

// Baseline der Kernfelder (date/startTime/location) kommt aus dem State nach dem
// Befüllen — identisch mit PATCH-Body, kein Falsch-Alarm bevor state synchron ist.
watch(
  event,
  (e) => {
    if (!e) {
      baselineCoreSnapshot.value = null
      return
    }
    state.name = e.name
    state.date = dateString(e.date)
    state.startTime = e.startTime ?? ''
    state.durationHours = e.duration != null ? Math.floor(e.duration / 60) : undefined
    state.durationMinutes = e.duration != null ? e.duration % 60 : undefined
    state.location = e.location ?? ''
    state.description = e.description ?? ''
    state.registrationDeadline = dateString(e.registrationDeadline)
    state.announcementLink = e.announcementLink ?? ''
    state.raceType = e.raceType ?? undefined
    state.championshipType = e.championshipType ?? undefined
    state.priority = e.priority ?? undefined
    baselineCoreSnapshot.value = {
      date: state.date || null,
      startTime: state.startTime || null,
      location: state.location || null,
    }
  },
  { immediate: true },
)

// LADV-Diff live gegen den aktuellen Formular-State berechnen
const ladvDiff = computed<LadvDiff>(() => {
  if (!event.value?.ladvData) return {}
  return detectLadvDiff(
    {
      name: state.name,
      date: state.date || null,
      startTime: state.startTime || null,
      location: state.location || null,
      registrationDeadline: state.registrationDeadline || null,
      raceType: state.raceType ?? null,
    },
    event.value.ladvData,
  )
})

const raceTypeItems = [
  { label: 'Keine Angabe', value: undefined },
  { label: 'Bahn', value: 'track' },
  { label: 'Straße', value: 'road' },
  { label: 'Trail', value: 'trail' },
]

const championshipItems = [
  { label: 'Keine Meisterschaft', value: undefined },
  { label: 'BBM', value: 'bbm' },
  { label: 'NDM', value: 'ndm' },
  { label: 'DM', value: 'dm' },
]

const priorityItems = [
  { label: 'Keine Priorität', value: undefined },
  { label: 'A-Rennen', value: 'A' },
  { label: 'B-Rennen', value: 'B' },
  { label: 'C-Rennen', value: 'C' },
]

const loading = ref(false)
const suppressNotification = ref(false)

const currentCoreSnapshot = computed<EventCoreSnapshot>(() => ({
  date: state.date || null,
  startTime: state.startTime || null,
  location: state.location || null,
}))

const showCoreFieldsChangedHint = computed(() => {
  const baseline = baselineCoreSnapshot.value
  if (!baseline) return false
  return diffEventCoreFields(baseline, currentCoreSnapshot.value).length > 0
})

const CORE_FIELDS_CHANGED_HINT = 'Datum, Uhrzeit oder Ort wurde geändert. Beim Speichern werden alle Angemeldeten (zugesagt + vielleicht) per E-Mail und Push benachrichtigt.'

/**
 * Verlässt die Bearbeiten-Seite, ohne sie im History-Stack zu lassen: kam man vom Event,
 * einen Schritt zurück (Event-Daten vorher invalidieren), sonst den Eintrag ersetzen.
 */
async function leaveEdit() {
  if (isSamePath(window.history.state?.back, `/${id}`)) {
    await refreshNuxtData(`event-${id}`)
    router.back()
    return
  }
  await navigateTo(`/${id}`, { replace: true })
}

async function onSubmit(_formEvent: FormSubmitEvent<FormSchema>) {
  loading.value = true
  try {
    await $fetch(`/api/events/${id}`, {
      method: 'PATCH',
      body: {
        suppressNotification: suppressNotification.value || undefined,
        name: state.name,
        date: state.date || null,
        startTime: state.startTime || null,
        duration: ((state.durationHours ?? 0) * 60 + (state.durationMinutes ?? 0)) || null,
        location: state.location || null,
        description: state.description || null,
        registrationDeadline: hasCompetitionMetadata.value ? (state.registrationDeadline || null) : null,
        announcementLink: isLadvSource.value ? undefined : (state.announcementLink || null),
        raceType: hasCompetitionMetadata.value ? (state.raceType || null) : null,
        championshipType: hasCompetitionMetadata.value ? (state.championshipType || null) : null,
        priority: canEditPriority.value ? (state.priority || null) : undefined,
      },
    })
    toast.add({ title: 'Event gespeichert', color: 'success' })
    await leaveEdit()
  }
  catch {
    toast.add({ title: 'Fehler beim Speichern', color: 'error' })
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <UContainer class="py-10 max-w-xl">
    <div class="mb-8">
      <UButton
        :to="back.to.value"
        icon="i-ph-arrow-left"
        :label="back.label.value"
        color="neutral"
        variant="ghost"
        size="sm"
        class="mb-4"
        @click="back.goBack"
      />
      <h1 class="text-2xl font-bold tracking-tight text-highlighted">
        Event bearbeiten
      </h1>
      <p
        v-if="event"
        class="text-sm text-muted mt-1"
      >
        {{ event.name }}
      </p>
    </div>

    <div
      v-if="status === 'pending'"
      class="space-y-4"
    >
      <USkeleton
        v-for="i in 5"
        :key="i"
        class="h-12 w-full"
      />
    </div>

    <UForm
      v-else-if="event"
      :schema="formSchema"
      :state="state"
      class="space-y-5"
      @submit="onSubmit"
    >
      <!-- Name -->
      <UFormField
        name="name"
        label="Name"
        required
      >
        <UInput
          v-model="state.name"
          class="w-full"
        />
        <LadvDiffHint
          v-if="ladvDiff.name"
          :value="ladvDiff.name"
          @apply="state.name = ladvDiff.name!"
        />
      </UFormField>

      <!-- Datum -->
      <UFormField
        name="date"
        label="Datum"
      >
        <UInput
          v-model="state.date"
          type="date"
          class="w-full"
        />
        <LadvDiffHint
          v-if="ladvDiff.date"
          :value="ladvDiff.date"
          @apply="state.date = ladvDiff.date!"
        />
      </UFormField>

      <!-- Startzeit + Dauer -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <UFormField
          name="startTime"
          label="Startzeit"
        >
          <UInputTime
            v-model="startTimeModel"
            :hour-cycle="24"
            :step="{ minute: 5 }"
            :step-snapping="true"
            class="w-full"
          />
          <LadvDiffHint
            v-if="ladvDiff.startTime"
            :value="ladvDiff.startTime"
            @apply="state.startTime = ladvDiff.startTime!"
          />
        </UFormField>

        <UFormField
          name="durationHours"
          label="Dauer"
          class="sm:col-span-2"
        >
          <div class="flex items-center gap-2">
            <UInputNumber
              v-model="state.durationHours"
              :min="0"
              placeholder="0"
              class="flex-1 min-w-0"
            />
            <span class="text-sm text-muted shrink-0">h</span>
            <UInputNumber
              v-model="state.durationMinutes"
              :min="0"
              :max="55"
              :step="5"
              placeholder="0"
              class="flex-1 min-w-0"
            />
            <span class="text-sm text-muted shrink-0">min</span>
          </div>
        </UFormField>
      </div>

      <!-- Ort -->
      <UFormField
        name="location"
        label="Ort"
      >
        <UInput
          v-model="state.location"
          class="w-full"
        />
        <LadvDiffHint
          v-if="ladvDiff.location"
          :value="ladvDiff.location"
          @apply="state.location = ladvDiff.location!"
        />
      </UFormField>

      <!-- Beschreibung -->
      <UFormField
        name="description"
        label="Beschreibung"
      >
        <UTextarea
          v-model="state.description"
          :rows="3"
          class="w-full"
        />
      </UFormField>

      <!-- Ausschreibungslink (nicht bei LADV — dort kommt er automatisch aus ladvData.url) -->
      <UFormField
        v-if="!isLadvSource"
        name="announcementLink"
        label="Ausschreibungslink"
      >
        <UInput
          v-model="state.announcementLink"
          type="url"
          placeholder="https://..."
          class="w-full"
        />
      </UFormField>

      <!-- Meldeschluss (Competition + LADV) -->
      <UFormField
        v-if="hasCompetitionMetadata"
        name="registrationDeadline"
        label="Meldeschluss"
      >
        <UInput
          v-model="state.registrationDeadline"
          type="date"
          class="w-full"
        />
        <LadvDiffHint
          v-if="ladvDiff.registrationDeadline"
          :value="ladvDiff.registrationDeadline"
          @apply="state.registrationDeadline = ladvDiff.registrationDeadline!"
        />
      </UFormField>

      <!-- Untergrund (Competition + LADV) -->
      <UFormField
        v-if="hasCompetitionMetadata"
        name="raceType"
        label="Untergrund"
      >
        <USelect
          v-model="state.raceType"
          :items="raceTypeItems"
          value-key="value"
          label-key="label"
          placeholder="Keine Angabe"
          class="w-full"
        />
        <LadvDiffHint
          v-if="ladvDiff.raceType"
          :value="ladvDiff.raceType === 'track' ? 'Bahn' : 'Straße'"
          @apply="state.raceType = ladvDiff.raceType"
        />
      </UFormField>

      <!-- Meisterschaft (Competition + LADV) -->
      <UFormField
        v-if="hasCompetitionMetadata"
        name="championshipType"
        label="Meisterschaft"
      >
        <USelect
          v-model="state.championshipType"
          :items="championshipItems"
          value-key="value"
          label-key="label"
          placeholder="Keine Meisterschaft"
          class="w-full"
        />
      </UFormField>

      <!-- Priorität (Competition + LADV, nur Admins) -->
      <UFormField
        v-if="canEditPriority"
        name="priority"
        label="Priorität"
      >
        <USelect
          v-model="state.priority"
          :items="priorityItems"
          value-key="value"
          label-key="label"
          placeholder="Keine Priorität"
          class="w-full"
        />
      </UFormField>

      <div
        v-if="showCoreFieldsChangedHint"
        class="rounded-lg border border-info/30 bg-info/10 p-3 space-y-2"
      >
        <p class="text-sm text-info flex items-start gap-2">
          <UIcon
            name="i-lucide-bell"
            class="shrink-0 mt-0.5"
          />
          {{ CORE_FIELDS_CHANGED_HINT }}
        </p>
        <UCheckbox
          v-if="isSuperuser"
          v-model="suppressNotification"
          label="Benachrichtigung nicht versenden"
          class="text-sm"
        />
      </div>

      <div class="flex justify-end gap-3 pt-2">
        <UButton
          color="neutral"
          variant="ghost"
          label="Abbrechen"
          @click="leaveEdit"
        />
        <UButton
          type="submit"
          label="Speichern"
          :loading="loading"
        />
      </div>
    </UForm>
  </UContainer>
</template>
