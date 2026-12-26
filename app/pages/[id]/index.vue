<script setup lang="ts">
import { can } from '~~/shared/utils/member/permissions'
import { generateEventOgDescription, isEventDetail } from '~~/shared/utils/event/events'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import { ladvTodo } from '~~/shared/utils/ladv/ladv-diff'
import { eventPreviewImage, isEventLinkPreview } from '~~/shared/utils/event/link-preview'
import { linkOrigin } from '~~/shared/utils/auth/link-origin'
import { loginPath } from '~~/shared/utils/auth/login-redirect'
import { isRegistrationLocked } from '~~/shared/utils/registration/registration'
import { legacyEventCommentsPath } from '~~/shared/utils/threads/thread-reference'

definePageMeta({ public: true, layout: 'subpage' })

const route = useRoute()
const config = useRuntimeConfig()
const id = route.params.id as string
const back = useBackLink({ to: '/', label: 'Events' })

// Aus der Eventliste kommend stehen Titel, Datum und Ort sofort da, der Rest lädt nach.
// Ohne Startwert wartet der Seitenwechsel wie üblich auf die Daten.
const preview = useEventListPreview(id)

const { loaded, event: response, status, error, refresh, reload, reloadAfterChange, fromCache } = useEventDetail(id, { lazy: !!preview })
await loaded

/** Gast bei einem internen Event: Es gibt nur die Angaben für die Link-Vorschau, die Seite führt zum Login. */
const needsLogin = computed(() => !!response.value && isEventLinkPreview(response.value))
const event = computed(() => response.value && !isEventLinkPreview(response.value) ? response.value : null)
const basics = computed(() => event.value ?? preview)

const pageTitle = computed(() => {
  const name = response.value?.name ?? preview?.name
  return name ? `${name} | Berlin Track Club` : 'Event | Berlin Track Club'
})
useHead(() => ({
  title: pageTitle.value,
  meta: needsLogin.value ? [{ name: 'robots', content: 'noindex' }] : [],
}))

useSeoMeta({
  title: pageTitle,
  ogTitle: pageTitle,

  description: () => generateEventOgDescription(response.value),
  ogDescription: () => generateEventOgDescription(response.value),

  twitterTitle: pageTitle,
  twitterDescription: () => generateEventOgDescription(response.value),

  ogUrl: `${linkOrigin(useRequestURL(), config.public)}/${id}`,
  ogType: 'website',
})

// Ersetzt das Standardbild aus `app.vue`. Ohne Event (404) bleibt es dabei.
const pictured = response.value ?? preview
if (pictured) defineOgImage('Event', eventPreviewImage(pictured), OG_IMAGE_SIZES)

// Datumsblatt und Fristen stimmen auch, wenn die Seite über Mitternacht offen bleibt.
const today = useToday()

// `idle`: Mit Startwert beginnt das Laden erst beim Einhängen der Seite.
const isLoading = computed(() => !response.value && (status.value === 'pending' || status.value === 'idle'))
// Bei 404 geht es zurück zur Eventliste.
const loadFailed = computed(() => !event.value && !!error.value && error.value.statusCode !== 404)

// Kein Platzhalter für die Leiste, wenn schon die Eventliste weiß, dass keine kommt.
const showBar = computed(() =>
  !!event.value || (isLoading.value && !(basics.value && isRegistrationLocked(basics.value, today.value))),
)
const hasRegistrationSheet = computed(() =>
  !!event.value && eventTypeCapabilities[event.value.type].hasWishDisciplines,
)
const hasLadvAdminFeatures = computed(() =>
  !!event.value && eventTypeCapabilities[event.value.type].hasLadvStandManagement,
)

const privateDetail = computed(() => event.value && isEventDetail(event.value) ? event.value : null)

const { session, loggedIn } = useUserSession()

// Erst im Browser: Leitete der Server weiter, zeigten Messenger die Vorschau der Startseite. Ersetzen, sonst
// führte Zurück vom Login wieder hierher und damit zum Login. Endet die Session eines Mitglieds, führt
// `lost-session.client.ts` zum Login; hier leitete die Startseite es sofort zurück.
onMounted(() => {
  watch(() => needsLogin.value && !loggedIn.value, (leave) => {
    if (leave) navigateTo(loginPath(route), { replace: true })
  }, { immediate: true })
})
const managesRegistrations = computed(() => can(session.value?.user, 'registrations.manage'))

// Vom Chat zurück steht das Event sofort da (wichtig für die Scroll-Position) und wird danach aktualisiert.
onMounted(() => {
  if (fromCache) reload()
})
useForegroundReload(loaded, reload.catchUp)

// Ältere Links zeigen auf den Anker `#kommentare`. Den sieht der Server nicht, daher erst hier.
onMounted(() => {
  watch(() => legacyEventCommentsPath({ pathname: route.path, hash: route.hash }), (chatPath) => {
    if (chatPath) navigateTo(chatPath, { replace: true })
  }, { immediate: true })
})

const registrationBar = useTemplateRef('registrationBar')
const registrationOpen = ref(false)
const registrationsOpen = ref(false)
const ladvTodosOnly = ref(false)

/**
 * So lange verdeckt das schließende Anmelde-Sheet die Leiste noch. Unten braucht vaul 500 ms, bremst
 * aber früh: Nach rund 200 ms ist die Leiste frei. Der Dialog am Desktop ist nach 200 ms weg.
 */
const BAR_COVERED_MS = 250

const ladvTodoCount = computed(() => managesRegistrations.value && hasLadvAdminFeatures.value
  ? privateDetail.value?.registrations.filter(ladvTodo).length ?? 0
  : 0,
)

function openRegistrations({ todosOnly }: { todosOnly: boolean }) {
  ladvTodosOnly.value = todosOnly
  registrationsOpen.value = true
}

// Mit dem letzten Todo verschwindet dessen Zeile, der Fokus geht dann auf die nächste.
const registrationsRow = useTemplateRef('registrationsRow')
const registrationsReturnFocus = () => ladvTodoCount.value
  ? null
  : (registrationsRow.value?.$el as HTMLElement | undefined)?.querySelector('button')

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
          :reload="reloadAfterChange"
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
          :today="today"
        />
        <EventInfo
          :event="basics"
          :today="today"
        />
      </template>
      <div
        v-else-if="isLoading || needsLogin"
        class="px-4 pt-2"
      >
        <USkeleton class="h-[22px] w-40" />
        <USkeleton class="mt-2.5 h-[35px] w-3/4" />
        <div class="mt-4 flex items-center gap-3.5">
          <USkeleton class="h-[61px] w-15 shrink-0" />
          <div class="space-y-2">
            <USkeleton class="h-5 w-32" />
            <USkeleton class="h-4 w-40" />
          </div>
        </div>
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
          class="h-11"
          @click="refresh()"
        />
      </div>

      <template v-else-if="event">
        <section
          v-if="ladvTodoCount"
          aria-label="LADV-Todos"
          class="mt-5 border-t border-accented"
        >
          <AppListRow
            icon="i-ph-list-checks"
            :title="ladvTodoCount === 1 ? '1 LADV-Todo offen' : `${ladvTodoCount} LADV-Todos offen`"
            aria-haspopup="dialog"
            @click="openRegistrations({ todosOnly: true })"
          />
        </section>

        <EventRegistrationsRow
          ref="registrationsRow"
          :event="event"
          :today="today"
          :class="ladvTodoCount ? '' : 'mt-5'"
          @open="openRegistrations({ todosOnly: false })"
        />

        <!--
          Kommentare nur für eingeloggte Mitglieder. Sie laden selbst: Beim Seitenwechsel
          wartet die Seite darauf (`suspensible`), kommen sie später dazu, steht hier
          so lange ein Platzhalter.
        -->
        <Suspense
          v-if="privateDetail"
          suspensible
        >
          <EventComments :event-id="id" />
          <template #fallback>
            <EventCommentsSkeleton />
          </template>
        </Suspense>

        <EventDetails
          :event="event"
          class="pt-7.5"
        />
      </template>

      <RegistrationBar
        v-if="showBar"
        ref="registrationBar"
        :event="event ?? null"
        :today="today"
        :reload="reloadAfterChange"
        @action="registrationOpen = true"
      />
      <RegistrationSheet
        v-if="privateDetail && hasRegistrationSheet"
        v-model:open="registrationOpen"
        :event="privateDetail"
        :reload="reloadAfterChange"
        :return-focus="() => registrationBar?.focusTarget()"
        @committed="registrationBar?.glow({ delay: BAR_COVERED_MS })"
      />
      <RegistrationListSheet
        v-if="privateDetail"
        v-model:open="registrationsOpen"
        v-model:todos-only="ladvTodosOnly"
        :event="privateDetail"
        :today="today"
        :reload="reloadAfterChange"
        :return-focus="registrationsReturnFocus"
      />
    </div>
  </div>
</template>
