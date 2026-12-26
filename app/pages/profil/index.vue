<script setup lang="ts">
import { adminPagesFor } from '~~/shared/utils/admin/admin-pages'
import { ladvTodosSummary } from '~~/shared/utils/ladv/ladv-todos'
import { notificationFailuresLabel } from '~~/shared/utils/notification/notification-job-list'
import { can, roleLabel } from '~~/shared/utils/member/permissions'

definePageMeta({ title: 'Profil', layout: 'subpage' })

useHead({ title: 'Profil | Berlin Track Club' })

const CAMPAI_ROOM_URL = 'https://app.campai.com/pt/9a0cd/rooms/room/68824da1b5ee20b6a537866d/channel'

const { user } = useUserSession()
const role = computed(() => user.value ? roleLabel(user.value) : null)
const adminPaths = computed(() => adminPagesFor(user.value).map(page => page.path))

const fullName = computed(() => [user.value?.firstName, user.value?.lastName].filter(Boolean).join(' '))
const avatarUrl = computed(() => user.value?.avatarUrl ? `${user.value.avatarUrl}?size=large` : undefined)
const sections = computed(() => (user.value?.sections ?? []).join(' · '))

const { isInstalledPwa, isStateKnown, isPushOn, init: initPush } = usePushNotifications()
onMounted(() => initPush())

const pushDescription = computed(() => {
  if (!isStateKnown.value) return 'Push und E-Mail'
  return `Push auf diesem Gerät ist ${isPushOn.value ? 'an' : 'aus'}`
})

const ladvTodos = can(user.value, 'registrations.manage') ? useLadvTodos({ extra: true }) : undefined
/** Beim ersten Laden und bei Fehlern ohne Zahl. */
const ladvTodosLine = computed(() => ladvTodos?.todos.value && !ladvTodos.outdated.value
  ? ladvTodosSummary(ladvTodos.todos.value, ladvTodos.today.value)
  : { text: 'Offene An- und Abmeldungen', overdue: false },
)

const notifications = can(user.value, 'notifications.manage') ? useNotificationSummary() : undefined
/** Ohne Fehler, beim ersten Laden und wenn das scheitert, bleibt es beim festen Text. */
const notificationFailures = computed(() => notifications?.summary.value && !notifications.outdated.value
  ? notificationFailuresLabel(notifications.summary.value.recentFailures)
  : null,
)

const logoutOpen = ref(false)
const managementId = useId()

const FOOTER_LINKS = [
  { 'to': SITE_LINKS.website, 'icon': 'i-ph-globe', 'aria-label': 'Website des Berlin Track Club' },
  { 'to': SITE_LINKS.instagram, 'icon': 'i-ph-instagram-logo', 'aria-label': 'Instagram' },
  { 'to': SITE_LINKS.github, 'icon': 'i-ph-github-logo', 'aria-label': 'GitHub' },
]

/** Trennlinie über jeder Zeile außer der ersten, sie beginnt am Text. */
const rowsClass = '*:gap-3.5 *:py-2 *:not-first:before:absolute *:not-first:before:top-0 *:not-first:before:right-4 *:not-first:before:left-13 *:not-first:before:h-px *:not-first:before:bg-(--ui-border-accented)'
</script>

<template>
  <div>
    <AppTopBar
      title="Profil"
      line-on-scroll
    />

    <!-- Den Leerraum für Navigation und sicheren Rand bringt app.vue mit. -->
    <div class="mx-auto w-full max-w-(--app-column-width) lg:pb-14">
      <section
        aria-label="Person"
        class="flex items-center gap-4 px-4 pt-2.5 pb-5.5"
      >
        <!-- Der Name steht daneben. -->
        <UAvatar
          aria-hidden="true"
          :src="avatarUrl"
          :alt="fullName"
          class="size-18 shrink-0 bg-accented text-2xl"
          :class="{ 'ring-2 ring-primary': role }"
          :ui="{ fallback: 'font-bold text-default' }"
        />
        <div class="min-w-0 wrap-anywhere text-muted">
          <p class="font-display text-[22px] leading-7 font-semibold tracking-[-0.01em] text-default">
            {{ fullName }}
          </p>
          <p class="mt-0.5 text-[15px] leading-[21px]">
            {{ user?.email }}
          </p>
          <p
            v-if="role || sections"
            class="mt-0.5 text-sm leading-5"
          >
            <span
              v-if="role"
              class="font-semibold text-(--accent-text)"
            >{{ role }}</span>{{ role && sections ? ' · ' : '' }}{{ sections }}
          </p>
        </div>
      </section>

      <section
        aria-label="Einstellungen"
        :class="rowsClass"
      >
        <AppListRow
          icon="i-ph-bell"
          title="Benachrichtigungen"
          :description="pushDescription"
          to="/profil/benachrichtigungen"
          class="min-h-16"
        />
        <AppListRow
          icon="i-ph-calendar-plus"
          title="Kalender-Abo"
          description="Events in deiner Kalender-App"
          to="/profil/kalender"
          class="min-h-16"
        />
        <!-- Der Server kennt die installierte App nicht. Dort blendet das CSS die Zeile vom ersten Bild an aus. -->
        <AppListRow
          v-if="!isInstalledPwa"
          icon="i-ph-device-mobile"
          title="App installieren"
          to="/installieren"
          class="min-h-14 [@media(display-mode:standalone)]:hidden"
        />
        <AppListRow
          icon="i-ph-sun"
          title="Darstellung"
          class="min-h-14"
        >
          <template #trailing>
            <AppColorModeSelect />
          </template>
        </AppListRow>
      </section>

      <section
        v-if="adminPaths.length"
        :aria-labelledby="managementId"
        class="mt-6.5"
      >
        <h2
          :id="managementId"
          class="px-4 pb-0.5 text-sm leading-5 tracking-normal text-muted"
        >
          Verwaltung
        </h2>
        <div :class="rowsClass">
          <AppListRow
            v-if="adminPaths.includes('/admin/ladv-todos')"
            icon="i-ph-list-checks"
            title="LADV-Todos"
            :description="ladvTodosLine.overdue ? undefined : ladvTodosLine.text"
            to="/admin/ladv-todos"
            class="min-h-16"
          >
            <span
              v-if="ladvTodosLine.overdue"
              class="block text-sm text-(--status-negative)"
            >{{ ladvTodosLine.text }}</span>
          </AppListRow>
          <AppListRow
            v-if="adminPaths.includes('/admin/orte')"
            icon="i-ph-map-pin"
            title="Orte"
            description="Auswahl beim Erstellen von Events"
            to="/admin/orte"
            class="min-h-16"
          />
          <AppListRow
            v-if="adminPaths.includes('/admin/mitglieder')"
            icon="i-ph-users"
            title="Mitglieder"
            description="Rollen, Logins und Push"
            to="/admin/mitglieder"
            class="min-h-16"
          />
          <AppListRow
            v-if="adminPaths.includes('/admin/versand')"
            icon="i-ph-paper-plane-tilt"
            title="Versand"
            :description="notificationFailures ? undefined : 'Push und E-Mails an Mitglieder'"
            to="/admin/versand"
            class="min-h-16"
          >
            <span
              v-if="notificationFailures"
              class="block text-sm text-(--status-negative)"
            >{{ notificationFailures }}</span>
          </AppListRow>
          <AppListRow
            v-if="adminPaths.includes('/admin/system')"
            icon="i-ph-gear"
            title="System"
            description="Campai-Sync, LADV-Sync und Profilbilder"
            to="/admin/system"
            class="min-h-16"
          />
        </div>
      </section>

      <section
        aria-label="Hilfe und Ausloggen"
        class="mt-6.5"
        :class="rowsClass"
      >
        <AppListRow
          icon="i-ph-question"
          title="Fragen oder Probleme?"
          description="Schreib uns in Campai"
          :to="CAMPAI_ROOM_URL"
          external
          class="min-h-16"
        />
        <AppListRow
          icon="i-ph-sign-out"
          title="Ausloggen"
          :chevron="false"
          class="min-h-14"
          @click="logoutOpen = true"
        />
      </section>

      <!-- Mobil gibt es keinen Footer. -->
      <footer class="mt-7.5 flex flex-col items-center text-sm text-muted lg:hidden">
        <div class="flex gap-1.5">
          <UButton
            v-for="link in FOOTER_LINKS"
            :key="link.to"
            v-bind="link"
            target="_blank"
            color="neutral"
            variant="ghost"
            class="size-11 justify-center p-0 text-muted"
            :ui="{ leadingIcon: 'size-5.5' }"
          />
        </div>
        <p>© {{ new Date().getFullYear() }} · Paul Diepold</p>
      </footer>
    </div>

    <LogoutConfirm v-model:open="logoutOpen" />
  </div>
</template>
