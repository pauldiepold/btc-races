<script setup lang="ts">
import type { FixedLocation, LocationSuggestion } from '~~/shared/types/locations'
import { locationChanges, locationInput, locationLinkProblem, type LocationFormValues } from '~~/shared/utils/location/locations'

/**
 * Einen festen Ort anlegen, bearbeiten, löschen oder aus einem Vorschlag übernehmen. Je Ort mit
 * `:key` einhängen. Scheitert das Speichern, bleibt das Sheet mit den Eingaben offen.
 */
const props = defineProps<{
  /** Zum Bearbeiten. */
  location?: FixedLocation
  /** Zum Übernehmen. */
  suggestion?: LocationSuggestion
  /** Lädt die Orte neu. */
  reload: () => Promise<unknown>
  returnFocus: () => HTMLElement | null | undefined
}>()

const open = defineModel<boolean>('open', { default: false })

const toast = useToast()
const id = useId()

/** Name, den die Events bisher haben. */
const currentName = props.location?.name ?? props.suggestion?.name
const values = reactive<LocationFormValues>({
  name: currentName ?? '',
  address: props.location?.address ?? '',
  mapsUrl: props.location?.mapsUrl ?? '',
})

const title = props.location ? 'Ort bearbeiten' : props.suggestion ? 'Ort übernehmen' : 'Neuer Ort'
const isRenamed = computed(() => !!currentName && !!values.name.trim() && values.name.trim() !== currentName)

const saving = ref(false)
const nameProblem = ref('')
const linkProblem = ref('')
const problem = ref('')
watch(() => values.name, () => nameProblem.value = '')
watch(() => values.mapsUrl, () => linkProblem.value = '')

function checkLink() {
  linkProblem.value = locationLinkProblem(values.mapsUrl) ?? ''
}

async function save() {
  // `open`: Tipps während des Schließens zählen nicht mehr.
  if (saving.value || !open.value || !values.name.trim()) return
  checkLink()
  if (linkProblem.value) return

  saving.value = true
  problem.value = ''
  try {
    if (props.location) await $fetch(`/api/admin/locations/${props.location.id}`, { method: 'PATCH', body: locationChanges(props.location, values) })
    else await $fetch('/api/admin/locations', { method: 'POST', body: { ...locationInput(values), fromName: props.suggestion?.name } })
  }
  catch (err) {
    fail(err)
    saving.value = false
    return
  }
  refreshEventLists()
  await props.reload()
  saving.value = false
  open.value = false
  toast.add({ title: 'Ort gespeichert', color: 'success' })
}

function fail(err: unknown) {
  const message = fetchErrorMessage(err, 'Der Ort wurde nicht gespeichert. Versuche es noch einmal.')
  if (!open.value) toast.add({ title: 'Ort nicht gespeichert', description: message, color: 'error' })
  else if ((err as { data?: { message?: string } }).data?.message === 'location_name_taken') nameProblem.value = message
  else problem.value = message
}

// ─── Löschen ──────────────────────────────────────────────────────────────────
const { open: deleteOpen, loading: deleting, problem: deleteProblem, confirm: confirmDelete } = useConfirmedAction({
  failedTitle: 'Ort nicht gelöscht',
  run: async () => {
    await $fetch(`/api/admin/locations/${props.location!.id}`, { method: 'DELETE' })
    refreshEventLists()
    await props.reload()
    toast.add({ title: 'Ort gelöscht', color: 'success' })
    return undefined
  },
})

function openDelete() {
  open.value = false
  deleteOpen.value = true
}

const inputUi = { base: 'h-12 px-3 text-base md:text-base ring-(--field-border)' }
const labelClass = 'mb-1.5 block font-semibold'
const problemClass = 'mt-1.5 text-sm font-medium text-(--status-negative)'
</script>

<template>
  <AppSheet
    v-model:open="open"
    :title="title"
    :return-focus="deleteOpen ? undefined : returnFocus"
  >
    <form
      :id="`${id}-form`"
      novalidate
      class="flex flex-col gap-4"
      @submit.prevent="save"
    >
      <div>
        <label
          :for="`${id}-name`"
          :class="labelClass"
        >Name</label>
        <UInput
          :id="`${id}-name`"
          v-model="values.name"
          :readonly="saving"
          :aria-invalid="!!nameProblem || undefined"
          :aria-describedby="`${id}-name-info`"
          placeholder="z. B. Dominicus Sportplatz"
          autocomplete="off"
          class="w-full"
          :ui="inputUi"
        />
        <!-- Die Umgebung steht immer da, sonst lesen Screenreader eine neue Zeile nicht vor. -->
        <div
          :id="`${id}-name-info`"
          aria-live="polite"
        >
          <p
            v-if="nameProblem"
            :class="problemClass"
          >
            {{ nameProblem }}
          </p>
          <p
            v-if="isRenamed"
            class="mt-1.5 text-sm text-muted"
          >
            Alle Events mit diesem Ort bekommen den neuen Namen, auch vergangene.
            <template v-if="location">
              Trefft ihr euch jetzt woanders, lege lieber einen neuen Ort an.
            </template>
          </p>
        </div>
      </div>

      <div>
        <label
          :for="`${id}-address`"
          :class="labelClass"
        >Adresse <span class="text-sm font-normal text-muted">optional</span></label>
        <UInput
          :id="`${id}-address`"
          v-model="values.address"
          :readonly="saving"
          placeholder="Straße, PLZ und Ort"
          autocomplete="off"
          class="w-full"
          :ui="inputUi"
        />
      </div>

      <div>
        <label
          :for="`${id}-link`"
          :class="labelClass"
        >Google-Maps-Link <span class="text-sm font-normal text-muted">optional</span></label>
        <UInput
          :id="`${id}-link`"
          v-model="values.mapsUrl"
          type="url"
          :readonly="saving"
          :aria-invalid="!!linkProblem || undefined"
          :aria-describedby="`${id}-link-info`"
          placeholder="https://maps.app.goo.gl/…"
          autocomplete="off"
          class="w-full"
          :ui="inputUi"
          @blur="checkLink"
        />
        <div
          :id="`${id}-link-info`"
          aria-live="polite"
        >
          <p
            v-if="linkProblem"
            :class="problemClass"
          >
            {{ linkProblem }}
          </p>
          <p
            v-else
            class="mt-1.5 text-sm text-muted"
          >
            Für einen genauen Treffpunkt: In Google Maps auf „Teilen“ tippen und den Link kopieren.
          </p>
        </div>
      </div>
    </form>

    <div
      v-if="location"
      class="-mx-4 mt-4 border-t border-accented"
    >
      <AppListRow
        icon="i-ph-trash"
        title="Ort löschen"
        destructive
        class="min-h-14"
        aria-haspopup="dialog"
        :loading="saving"
        :chevron="false"
        @click="openDelete"
      />
    </div>

    <template #footer>
      <p
        v-if="problem"
        role="alert"
        class="mb-1 text-sm font-medium text-(--status-negative)"
      >
        {{ problem }}
      </p>
      <UButton
        type="submit"
        :form="`${id}-form`"
        :label="suggestion ? 'Übernehmen' : 'Speichern'"
        :disabled="saving || !values.name.trim()"
        :loading="saving"
        block
        class="h-12 text-base font-bold"
      />
    </template>
  </AppSheet>

  <AppConfirm
    v-if="location"
    v-model:open="deleteOpen"
    title="Ort löschen?"
    :description="`„${location.name}“ steht dann nicht mehr zur Auswahl. Events behalten den Namen, aber ohne Adresse und Google-Maps-Link.`"
    confirm-label="Ort löschen"
    cancel-label="Nicht löschen"
    destructive
    :loading="deleting"
    :problem="deleteProblem"
    :return-focus="returnFocus"
    @confirm="confirmDelete"
  />
</template>
