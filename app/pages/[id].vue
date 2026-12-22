<script setup lang="ts">
import type { EventDetail, EventPublicDetail, EventResponse } from '~~/shared/types/events'
import { generateEventOgDescription, isEventPublicDetail } from '~~/shared/utils/events'
import { eventTypeCapabilities } from '~~/shared/utils/event-types/capabilities'
import { isRegistrationLocked } from '~~/shared/utils/registration'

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

// Kein Platzhalter für die Leiste, wenn schon die Eventliste weiß, dass keine kommt.
const showBar = computed(() =>
  !!event.value || (isLoading.value && !(basics.value && isRegistrationLocked(basics.value))),
)
const hasRegisterForm = computed(() =>
  !!basics.value && eventTypeCapabilities[basics.value.type].hasWishDisciplines,
)
const hasLadvAdminFeatures = computed(() =>
  !!event.value && eventTypeCapabilities[event.value.type].hasLadvStandManagement,
)

const isPublic = computed(() => !!event.value && isEventPublicDetail(event.value))
const publicDetail = computed(() => isPublic.value ? event.value as EventPublicDetail : null)
const privateDetail = computed(() => !isPublic.value ? event.value as EventDetail : null)

const { session, loggedIn } = useUserSession()
const isAdmin = computed(() => session.value?.user?.role === 'admin' || session.value?.user?.role === 'superuser')

// Anders als `refresh` behält das den alten Stand, wenn es scheitert (Funkloch): Sonst
// verschwände die Seite, nur weil nach einer Antwort das Neuladen nicht klappt.
async function reload(): Promise<boolean> {
  try {
    event.value = await $fetch<EventResponse>(`/api/events/${id}`)
    return true
  }
  catch {
    return false
  }
}

const registerForm = useTemplateRef<HTMLElement>('registerForm')

function showRegisterForm() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  registerForm.value?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' })
  registerForm.value?.focus({ preventScroll: true })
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
        <EventAdminMenu
          v-if="privateDetail"
          :event="privateDetail"
          :refresh="refresh"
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
        :show-form="loggedIn && hasRegisterForm"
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
          <div
            v-if="privateDetail && hasRegisterForm"
            ref="registerForm"
            tabindex="-1"
            class="mt-7 scroll-mt-[calc(var(--app-top-bar-height)+0.75rem)] rounded-sm border border-default bg-elevated p-5 outline-none lg:scroll-mt-[calc(var(--ui-header-height)+0.75rem)]"
          >
            <EventRegisterForm
              :event="privateDetail"
              @refresh="refresh"
            />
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

      <RegistrationBar
        v-if="showBar"
        :event="event ?? null"
        :reload="reload"
        @action="showRegisterForm"
      />
    </div>
  </div>
</template>
