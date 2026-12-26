<script setup lang="ts">
import { can } from '~~/shared/utils/member/permissions'
import { lastSyncLabel } from '~~/shared/utils/admin/system-status'

definePageMeta({ title: 'System', layout: 'subpage' })

useHead({ title: 'System | Berlin Track Club' })

const { isLive } = useRuntimeConfig().public
const back = useBackLink({ to: '/profil', label: 'Profil' })
const headingId = useId()
const { user } = useUserSession()

const { loaded, systemStatus, today, status, refresh, reload, change } = useSystemStatus()

const lastSync = (at: string | null) => lastSyncLabel(at, { now: today.value, isLive })

/** Nach dem Anlegen bleibt der Abschnitt mit dem Ergebnis stehen, beim nächsten Öffnen fehlt er. */
const threadsCreated = ref(false)
function onThreadsCreated() {
  threadsCreated.value = true
  change({ superuser: { ...systemStatus.value!.superuser!, eventsWithoutThread: 0 } })
  reload()
}

const headingClass = 'px-4 pb-0.5 text-sm leading-5 tracking-normal text-muted'
/** Trennlinie über jeder Zeile außer der ersten, sie beginnt am Text. */
const rowsClass = '*:gap-3.5 *:py-3.5 *:not-first:before:absolute *:not-first:before:top-0 *:not-first:before:right-4 *:not-first:before:left-13 *:not-first:before:h-px *:not-first:before:bg-(--ui-border-accented)'

await loaded
</script>

<template>
  <div>
    <AppTopBar
      title="System"
      large-title
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />

    <!-- Den Leerraum für Navigation und sicheren Rand bringt app.vue mit. -->
    <div class="mx-auto w-full max-w-(--app-column-width) lg:pb-14">
      <!-- Ändern sich Höhen im ersten Abschnitt, `AdminSystemSkeleton` nachziehen. -->
      <div
        v-if="systemStatus"
        class="space-y-6.5 pt-4"
      >
        <section :aria-labelledby="`${headingId}-data`">
          <h2
            :id="`${headingId}-data`"
            :class="headingClass"
          >
            Daten aktualisieren
          </h2>
          <div :class="rowsClass">
            <AdminMemberSyncRow
              :description="lastSync(systemStatus.lastMemberSync)"
              :missing-members="systemStatus.missingMembers"
              :can-override-brake="can(user, 'members.override-emergency-brake')"
              :change="change"
              :reload="reload"
            />
            <AdminLadvSyncRow
              :description="lastSync(systemStatus.lastLadvSync)"
              :reload="reload"
            />
            <AdminAvatarRow
              :avatars="systemStatus.avatars"
              :reload="reload"
            />
          </div>
        </section>

        <template v-if="systemStatus.superuser">
          <section
            v-if="systemStatus.superuser.eventsWithoutThread || threadsCreated"
            :aria-labelledby="`${headingId}-release`"
          >
            <h2
              :id="`${headingId}-release`"
              :class="headingClass"
            >
              Einmalig nach dem Release
            </h2>
            <div :class="rowsClass">
              <AdminEventThreadsRow
                :count="systemStatus.superuser.eventsWithoutThread"
                @done="onThreadsCreated"
              />
            </div>
          </section>

          <section :aria-labelledby="`${headingId}-test`">
            <h2
              :id="`${headingId}-test`"
              :class="headingClass"
            >
              Testen
            </h2>
            <div :class="rowsClass">
              <AdminTestPushRow
                :reach="systemStatus.superuser.push"
                :reload="reload"
              />
            </div>
          </section>

          <section
            v-if="!isLive"
            :aria-labelledby="`${headingId}-preview`"
          >
            <h2
              :id="`${headingId}-preview`"
              :class="headingClass"
            >
              Nur auf Preview
            </h2>
            <div :class="rowsClass">
              <AdminSeedRow />
            </div>
          </section>
        </template>
      </div>

      <AppEmptyState
        v-else-if="status === 'error'"
        role="alert"
        icon="i-ph-wifi-slash"
        title="System konnte nicht geladen werden"
        description="Prüfe deine Verbindung und versuche es noch einmal."
      >
        <UButton
          label="Erneut versuchen"
          class="h-11 px-4 text-base font-bold"
          @click="refresh()"
        />
      </AppEmptyState>

      <AdminSystemSkeleton v-else />
    </div>
  </div>
</template>
