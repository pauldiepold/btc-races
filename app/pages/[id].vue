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

const { data: event, status, refresh } = await useFetch<EventResponse>(`/api/events/${id}`, {
  key: `event-${id}`,
  onResponseError({ response }) {
    if (response.status === 404) {
      toast.add({ title: 'Event nicht gefunden', color: 'error' })
      navigateTo('/')
    }
  },
})

useHead(() => ({
  title: event.value ? `${event.value.name} | Berlin Track Club` : 'Event | Berlin Track Club',
}))

useSeoMeta({
  title: () => event.value ? `${event.value.name} | Berlin Track Club` : 'Event | Berlin Track Club',
  ogTitle: () => event.value ? `${event.value.name} | Berlin Track Club` : 'Event | Berlin Track Club',

  description: () => generateEventOgDescription(event.value),
  ogDescription: () => generateEventOgDescription(event.value),

  twitterTitle: () => event.value ? `${event.value.name} | Berlin Track Club` : 'Event | Berlin Track Club',
  twitterDescription: () => generateEventOgDescription(event.value),

  ogUrl: `${config.public.siteUrl}/${id}`,
  ogType: 'website',
})

defineOgImage('Default', { title: 'Berlin Track Club' }, [
  { key: 'og', width: 1200, height: 630 },
  { key: 'whatsapp', width: 600, height: 600 },
])

const isInitialLoading = computed(() => status.value === 'pending' && !event.value)

const isCancelled = computed(() => !!event.value?.cancelledAt)
// Gäste zum Einloggen einladen, solange es noch etwas anzumelden gibt.
const canJoin = computed(() => !!event.value && !isCancelled.value && !isEventPast(event.value.date))
const hasLadvAdminFeatures = computed(() =>
  !!event.value && eventTypeCapabilities[event.value.type].hasLadvStandManagement,
)

const isPublic = computed(() => !!event.value && isEventPublicDetail(event.value))
const publicDetail = computed(() => isPublic.value ? event.value as EventPublicDetail : null)
const privateDetail = computed(() => !isPublic.value ? event.value as EventDetail : null)

const { session } = useUserSession()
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
const detailHeader = useTemplateRef('detailHeader')
const titleElement = computed(() => detailHeader.value?.titleElement ?? null)

// Link teilen
const { share } = useShare()

function shareEvent() {
  if (!event.value) return
  share({ title: event.value.name, url: window.location.href })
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
      :title="event?.name ?? ''"
      :title-element="titleElement"
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    >
      <template #actions>
        <AppTopBarButton
          v-if="event"
          icon="i-ph-share-network"
          label="Teilen"
          @click="shareEvent"
        />
      </template>
    </AppTopBar>

    <!-- Eingeloggt kommt der Leerraum am Seitenende mobil von der Navigation (app.vue) -->
    <UContainer
      class="pt-4 lg:pt-0 lg:pb-14"
      :class="isPublic ? 'pb-10' : 'pb-0'"
    >
      <!-- Lade-Zustand -->
      <div
        v-if="isInitialLoading"
        class="flex flex-col gap-8 lg:flex-row lg:gap-16"
      >
        <div class="flex-1 space-y-6">
          <div class="space-y-3">
            <USkeleton class="h-8 w-2/3" />
            <USkeleton class="h-4 w-1/3" />
          </div>
          <USkeleton class="h-32 w-full" />
          <USkeleton class="h-48 w-full" />
        </div>
        <div class="lg:w-72 xl:w-80 space-y-4">
          <USkeleton class="h-24 w-full" />
          <USkeleton class="h-16 w-full" />
        </div>
      </div>

      <div v-else-if="event">
        <!-- Header (inkl. LADV-Infos und Wettbewerbe): volle Breite -->
        <EventDetailHeader
          ref="detailHeader"
          :event="event"
          class="mb-8 lg:mb-16"
        />

        <!-- Abgesagt-Alert -->
        <UAlert
          v-if="isCancelled"
          icon="i-ph-warning-circle"
          color="error"
          variant="subtle"
          title="Dieses Event wurde abgesagt"
          class="mb-8"
        >
          <template #description>
            <p>Abgesagt am {{ formatDate(event.cancelledAt) }}</p>
            <p
              v-if="event.cancelReason"
              class="mt-1"
            >
              <span class="font-medium">Grund:</span> {{ event.cancelReason }}
            </p>
          </template>
        </UAlert>

        <!-- Two-Column Layout -->
        <div class="flex flex-col gap-8 lg:flex-row lg:gap-12 lg:items-start">
          <!-- Sidebar: order-1 auf Mobile (erscheint vor den Listen), lg:order-2 -->
          <aside
            v-if="!isPublic || canJoin"
            class="order-1 lg:order-2 lg:w-72 xl:w-80 lg:shrink-0 lg:sticky lg:top-[calc(var(--ui-header-height)+2rem)] flex flex-col gap-8"
          >
            <!-- Admin-Aktionen: auf Mobile zuerst, auf Desktop nach der Anmeldung -->
            <div
              v-if="canEdit"
              class="order-1 lg:order-2 space-y-3"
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

            <!-- Deine Anmeldung / Login-CTA: auf Mobile nach Admin, auf Desktop zuerst -->
            <div class="order-2 lg:order-1 bg-elevated border border-default rounded-[--ui-radius] p-5">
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
          </aside>

          <!-- Main: Info + Listen — order-2 auf Mobile, lg:order-1 -->
          <div class="order-2 lg:order-1 flex-1 min-w-0">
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

            <div
              v-if="isAdmin && hasLadvAdminFeatures && privateDetail"
              class="mt-12"
            >
              <EventAdminLadvTodos
                :event="privateDetail"
                @refresh="refresh"
              />
            </div>
          </div>
        </div>

        <!-- Kommentare nur für eingeloggte Mitglieder; öffentliche Event-Seite bleibt ohne -->
        <EventComments
          v-if="!isPublic"
          :event-id="id"
        />
      </div>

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
    </UContainer>
  </div>
</template>
