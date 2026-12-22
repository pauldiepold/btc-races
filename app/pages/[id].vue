<script setup lang="ts">
import type { EventDetail, EventPublicDetail, EventResponse } from '~~/shared/types/events'
import { generateEventOgDescription, isEventPublicDetail } from '~~/shared/utils/events'
import { isEventPast } from '~~/shared/utils/deadlines'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'

definePageMeta({ public: true, layout: 'subpage' })

const route = useRoute()
const toast = useToast()
const config = useRuntimeConfig()
const id = route.params.id as string
const back = useBackLink({ to: '/', label: 'Alle Events' })

// Aus der Eventliste kommend stehen Titel, Datum und Ort sofort da, der Rest lädt nach.
// Ohne Startwert wartet der Seitenwechsel wie üblich auf die Daten.
const preview = useEventListPreview(id)

const { data: event, status, error, refresh } = await useFetch<EventResponse>(`/api/events/${id}`, {
  key: `event-${id}`,
  lazy: !!preview,
  onResponseError({ response }) {
    if (response.status === 404) {
      toast.add({ title: 'Event nicht gefunden', color: 'error' })
      navigateTo('/')
    }
  },
})

const basics = computed(() => event.value ?? preview)

useHead(() => ({
  title: basics.value ? `${basics.value.name} | Berlin Track Club` : 'Event | Berlin Track Club',
}))

useSeoMeta({
  title: () => basics.value ? `${basics.value.name} | Berlin Track Club` : 'Event | Berlin Track Club',
  ogTitle: () => basics.value ? `${basics.value.name} | Berlin Track Club` : 'Event | Berlin Track Club',

  description: () => generateEventOgDescription(event.value),
  ogDescription: () => generateEventOgDescription(event.value),

  twitterTitle: () => basics.value ? `${basics.value.name} | Berlin Track Club` : 'Event | Berlin Track Club',
  twitterDescription: () => generateEventOgDescription(event.value),

  ogUrl: `${config.public.siteUrl}/${id}`,
  ogType: 'website',
})

defineOgImage('Default', { title: 'Berlin Track Club' }, [
  { key: 'og', width: 1200, height: 630 },
  { key: 'whatsapp', width: 600, height: 600 },
])

// `idle`: Mit Startwert beginnt das Laden erst beim Einhängen der Seite.
const isLoading = computed(() => !event.value && (status.value === 'pending' || status.value === 'idle'))
// Bei 404 geht es zurück zur Eventliste.
const loadFailed = computed(() => !event.value && !!error.value && error.value.statusCode !== 404)

const isCancelled = computed(() => !!event.value?.cancelledAt)
// Gäste zum Einloggen einladen, solange es noch etwas anzumelden gibt.
const canJoin = computed(() => !!event.value && !isCancelled.value && !isEventPast(event.value.date))
const hasLadvAdminFeatures = computed(() =>
  !!event.value && eventTypeCapabilities[event.value.type].hasLadvStandManagement,
)

const isPublic = computed(() => !!event.value && isEventPublicDetail(event.value))
const publicDetail = computed(() => isPublic.value ? event.value as EventPublicDetail : null)
const privateDetail = computed(() => !isPublic.value ? event.value as EventDetail : null)

const { session, loggedIn } = useUserSession()
const isAdmin = computed(() => session.value?.user?.role === 'admin' || session.value?.user?.role === 'superuser')
const isSuperuser = computed(() => session.value?.user?.role === 'superuser')
const isOwner = computed(() => !!session.value?.user?.id && privateDetail.value?.createdBy === session.value.user?.id)
const canEdit = computed(() => isAdmin.value || isOwner.value)

// Cancel / Uncancel
const cancelModal = ref(false)
const cancelLoading = ref(false)
const cancelReason = ref('')

async function confirmCancel() {
  if (!event.value) return
  cancelLoading.value = true
  try {
    await $fetch(`/api/events/${id}/cancel`, {
      method: 'POST',
      body: { reason: cancelReason.value },
    })
    toast.add({ title: 'Event abgesagt', color: 'success' })
    cancelModal.value = false
    cancelReason.value = ''
    await refresh()
  }
  catch {
    toast.add({ title: 'Fehler beim Absagen', color: 'error' })
  }
  finally {
    cancelLoading.value = false
  }
}

async function uncancel() {
  try {
    await $fetch(`/api/events/${id}/uncancel`, { method: 'POST' })
    toast.add({ title: 'Absage rückgängig gemacht', color: 'success' })
    await refresh()
  }
  catch {
    toast.add({ title: 'Fehler', color: 'error' })
  }
}

// Endgültiges Löschen (Superuser)
const deleteModal = ref(false)
const deleteLoading = ref(false)

async function confirmDelete() {
  if (!event.value) return
  deleteLoading.value = true
  try {
    await $fetch(`/api/events/${id}`, { method: 'DELETE' })
    toast.add({ title: 'Event gelöscht', color: 'success' })
    deleteModal.value = false
    await navigateTo('/')
  }
  catch {
    toast.add({ title: 'Fehler beim Löschen', color: 'error' })
  }
  finally {
    deleteLoading.value = false
  }
}

// Name in der Kopfleiste, sobald der große Titel weggescrollt ist
const titleBlock = useTemplateRef('titleBlock')
const titleElement = computed(() => titleBlock.value?.titleElement ?? null)

// Link teilen
const { share } = useShare()

function shareEvent() {
  if (!basics.value) return
  share({ title: basics.value.name, url: window.location.href })
}

// Admin Proxy-Anmeldung
const adminRegisterModal = ref(false)

async function onAdminRegisterDone() {
  await refresh()
}

// LADV Sync
const syncLoading = ref(false)

async function syncLadv() {
  if (!event.value) return
  syncLoading.value = true
  try {
    await $fetch<{ id: string, ladvDataChanged: boolean, cancelled: boolean }>(`/api/events/${id}/sync`, { method: 'POST' })
    await refresh()
    toast.add({ title: 'LADV-Daten aktualisiert', color: 'success' })

    if (event.value?.ladvData) {
      const { detectLadvDiff } = await import('~~/shared/utils/ladv')
      const diff = detectLadvDiff(event.value, event.value.ladvData)
      const diffCount = Object.keys(diff).length
      if (diffCount > 0) {
        toast.add({
          title: `${diffCount} Feld${diffCount > 1 ? 'er weichen' : ' weicht'} von LADV ab`,
          description: 'Im Bearbeitungsformular übernehmen',
          color: 'warning',
          actions: [{ label: 'Bearbeiten', onClick: () => { navigateTo(`/events/${id}/bearbeiten`) } }],
        })
      }
    }
  }
  catch (err: unknown) {
    const status = (err as { status?: number }).status
    if (status === 502) {
      toast.add({ title: 'LADV nicht erreichbar', description: 'Bitte später erneut versuchen.', color: 'error' })
    }
    else {
      toast.add({ title: 'Sync fehlgeschlagen', color: 'error' })
    }
  }
  finally {
    syncLoading.value = false
  }
}
</script>

<template>
  <div>
    <AppTopBar
      :title="basics?.name ?? ''"
      :title-element="titleElement"
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    >
      <template #actions>
        <AppTopBarButton
          v-if="basics"
          icon="i-ph-share-network"
          label="Teilen"
          @click="shareEvent"
        />
      </template>
    </AppTopBar>

    <!-- Eingeloggt kommt der Leerraum am Seitenende mobil von der Navigation (app.vue) -->
    <div
      class="mx-auto w-full max-w-(--app-column-width) lg:pb-14"
      :class="loggedIn ? '' : 'pb-10'"
    >
      <template v-if="basics">
        <EventTitleBlock
          ref="titleBlock"
          :event="basics"
        />
        <EventInfo :event="basics" />
      </template>
      <div
        v-else-if="isLoading"
        class="space-y-2.5 px-4 pt-2"
      >
        <USkeleton class="h-5 w-40" />
        <USkeleton class="h-8 w-3/4" />
        <USkeleton class="h-5 w-56" />
      </div>

      <EventDetailSkeleton
        v-if="isLoading"
        :show-comments="loggedIn"
      />

      <div
        v-else-if="loadFailed"
        class="px-4 py-10 text-center"
      >
        <p class="mb-4 text-muted">
          Das Event konnte nicht geladen werden.
        </p>
        <UButton
          label="Erneut versuchen"
          color="neutral"
          variant="outline"
          @click="refresh()"
        />
      </div>

      <template v-else-if="event">
        <div class="px-4">
          <!-- Deine Anmeldung / Login-CTA -->
          <div
            v-if="!isPublic || canJoin"
            class="mt-7 bg-elevated border border-default rounded-sm p-5"
          >
            <template v-if="isPublic">
              <p class="text-sm font-semibold text-highlighted mb-1">
                Anmeldung
              </p>
              <p class="text-sm text-muted mb-4">
                Melde dich an, um an diesem Event teilzunehmen.
              </p>
              <UButton
                :to="`/login?redirect=${encodeURIComponent(route.fullPath)}`"
                label="Jetzt einloggen"
                color="primary"
                block
              />
            </template>
            <EventRegisterForm
              v-else-if="privateDetail"
              :event="privateDetail"
              @refresh="refresh"
            />
          </div>

          <!-- Admin-Aktionen -->
          <div
            v-if="canEdit"
            class="mt-7 space-y-3"
          >
            <p class="text-xs font-medium text-muted uppercase tracking-widest mb-3">
              Admin
            </p>
            <div
              v-if="isAdmin && hasLadvAdminFeatures"
              class="flex items-center justify-between gap-2 mb-3"
            >
              <span
                v-if="event.ladvLastSync"
                class="flex items-center gap-1 text-xs text-muted"
              >
                <UIcon
                  name="i-ph-arrows-clockwise"
                  class="size-3.5 shrink-0"
                />
                LADV-Sync: {{ formatDateTime(event.ladvLastSync) }}
              </span>
              <span
                v-else
                class="text-xs text-muted"
              >Noch nicht synchronisiert</span>
              <UButton
                icon="i-ph-arrows-clockwise"
                label="Sync"
                color="neutral"
                variant="outline"
                size="xs"
                :loading="syncLoading"
                @click="syncLadv"
              />
            </div>
            <div class="flex flex-col gap-2">
              <LadvMeldelisteButtons
                v-if="isAdmin && hasLadvAdminFeatures && event.ladvId"
                :ladv-id="event.ladvId"
              />
              <UButton
                v-if="isAdmin && !isCancelled"
                icon="i-ph-user-plus"
                label="Person anmelden"
                color="primary"
                variant="outline"
                size="sm"
                block
                @click="adminRegisterModal = true"
              />
              <UButton
                :to="`/events/${id}/bearbeiten`"
                icon="i-ph-pencil-simple"
                label="Event bearbeiten"
                color="neutral"
                variant="outline"
                size="sm"
                block
              />
              <UButton
                v-if="canEdit && !isCancelled"
                icon="i-ph-x-circle"
                label="Event absagen"
                color="error"
                variant="outline"
                size="sm"
                block
                @click="cancelReason = ''; cancelModal = true"
              />
              <UButton
                v-if="canEdit && isCancelled"
                icon="i-ph-arrow-u-up-left"
                label="Reaktivieren"
                color="neutral"
                variant="outline"
                size="sm"
                block
                @click="uncancel"
              />
              <UButton
                v-if="isSuperuser"
                icon="i-ph-trash"
                label="Event löschen"
                color="error"
                variant="outline"
                size="sm"
                block
                @click="deleteModal = true"
              />
            </div>
          </div>

          <EventAdminLadvTodos
            v-if="isAdmin && hasLadvAdminFeatures && privateDetail"
            :event="privateDetail"
            @refresh="refresh"
          />

          <div class="mt-7">
            <EventRegistrationList
              v-if="isPublic"
              :event-type="event.type"
              :public-mode="true"
              :registration-counts="publicDetail!.registrationCounts"
            />
            <EventRegistrationList
              v-else-if="privateDetail"
              :registrations="privateDetail.registrations"
              :event-type="event.type"
              @refresh="refresh"
            />
          </div>

          <!--
            Kommentare nur für eingeloggte Mitglieder. Sie laden selbst: Beim Seitenwechsel
            wartet die Seite darauf (`suspensible`), kommen sie später dazu, steht hier
            so lange ein Platzhalter.
          -->
          <Suspense
            v-if="!isPublic"
            suspensible
          >
            <EventComments :event-id="id" />
            <template #fallback>
              <EventCommentsSkeleton />
            </template>
          </Suspense>
        </div>

        <EventDetails
          :event="event"
          class="pt-7"
        />
      </template>

      <!-- Absagen-Bestätigungsdialog -->
      <UModal v-model:open="cancelModal">
        <template #header>
          <div class="flex items-center gap-3">
            <UIcon
              name="i-ph-warning-circle"
              class="size-5 text-error shrink-0"
            />
            <p class="text-base font-semibold text-highlighted">
              Event absagen
            </p>
          </div>
        </template>

        <template #body>
          <p class="text-sm text-muted">
            Das Event wird als abgesagt markiert. Bestehende Anmeldungen bleiben erhalten. Die Absage kann rückgängig gemacht werden.
          </p>
          <div class="mt-4">
            <p class="text-xs font-medium text-highlighted uppercase tracking-wide mb-1.5">
              Grund <span class="normal-case font-normal text-muted">(optional)</span>
            </p>
            <UTextarea
              v-model="cancelReason"
              placeholder="Wird den Angemeldeten in der Absage-Mail und öffentlich auf der Event-Seite angezeigt…"
              class="w-full"
              :rows="2"
              :maxlength="500"
              autoresize
            />
          </div>
        </template>
        <template #footer>
          <div class="flex gap-2 ml-auto">
            <UButton
              label="Abbrechen"
              color="neutral"
              variant="ghost"
              @click="cancelModal = false"
            />
            <UButton
              label="Ja, absagen"
              color="error"
              :loading="cancelLoading"
              @click="confirmCancel"
            />
          </div>
        </template>
      </UModal>

      <AdminRegisterMemberModal
        v-if="privateDetail && isAdmin"
        v-model:open="adminRegisterModal"
        :event="privateDetail"
        @done="onAdminRegisterDone"
      />

      <!-- Löschen-Bestätigungsdialog (Superuser) -->
      <UModal v-model:open="deleteModal">
        <template #body>
          <div class="flex items-start gap-3">
            <UIcon
              name="i-ph-warning-circle"
              class="size-5 text-error shrink-0 mt-0.5"
            />
            <div>
              <p class="font-semibold text-highlighted">
                Event endgültig löschen?
              </p>
              <p class="text-sm text-muted mt-1">
                Das Event und alle Anmeldungen werden unwiderruflich gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.
              </p>
            </div>
          </div>
        </template>
        <template #footer>
          <div class="flex gap-2 ml-auto">
            <UButton
              label="Abbrechen"
              color="neutral"
              variant="ghost"
              @click="deleteModal = false"
            />
            <UButton
              label="Ja, löschen"
              color="error"
              :loading="deleteLoading"
              @click="confirmDelete"
            />
          </div>
        </template>
      </UModal>
    </div>
  </div>
</template>
