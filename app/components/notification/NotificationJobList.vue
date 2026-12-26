<script setup lang="ts">
import type { NotificationJobListItem } from '~~/shared/types/notifications'
import { activeNotificationJobFilters, type NotificationJobFilter } from '~~/shared/utils/notification/notification-job-filter'
import { groupNotificationJobs } from '~~/shared/utils/notification/notification-job-list'

/**
 * Versände nach Tagen, samt „Ältere laden“, Platzhaltern, Ladefehler und leerer Liste. Lädt
 * selbst und gilt für einen Filter, je Filter mit `:key` einhängen. Klebt etwas über ihr,
 * setzt die Seite dessen Unterkante als `--job-list-top`.
 */
const props = defineProps<{
  filter: NotificationJobFilter
  /** Die Platzhalter bleiben, bis auch feststeht, ob über der Liste ein Hinweis erscheint. Sonst springt sie. */
  hold: boolean
}>()

defineEmits<{ select: [job: NotificationJobListItem], resetFilter: [] }>()

const { jobs, total, hasOlder, loadOlder, loadingOlder, status, refresh, update } = useNotificationJobList(props.filter)
defineExpose({
  /** So viele passen insgesamt, `null`, solange sie laden. */
  total,
  update,
})

const today = useToday()
const days = computed(() => jobs.value && groupNotificationJobs(jobs.value, today.value))
const filtered = computed(() => activeNotificationJobFilters(props.filter).length > 0)
const headingId = useId()

const root = useTemplateRef<HTMLElement>('root')
const toast = useToast()

async function showOlder() {
  const shown = jobs.value!.length
  if (!await loadOlder()) {
    toast.add({
      id: 'notification-jobs-older',
      title: 'Ältere konnten nicht geladen werden',
      description: 'Prüfe deine Verbindung und versuche es noch einmal.',
      color: 'error',
    })
    return
  }
  await nextTick()
  // Ist der Button weg, geht es mit der ersten neuen Zeile weiter.
  if (!hasOlder.value) root.value?.querySelectorAll<HTMLElement>('[data-job]')[shown]?.focus({ preventScroll: true })
}
</script>

<template>
  <div
    ref="root"
    class="scroll-mt-(--job-list-top)"
  >
    <NotificationJobListSkeleton v-if="hold" />

    <template v-else-if="days?.length">
      <!-- Abstand zum vorigen Tag an der `section`: Im h2 würde er den klebenden Tag höher machen. -->
      <section
        v-for="{ day, label, jobs: dayJobs } in days"
        :key="day"
        :aria-labelledby="`${headingId}-${day}`"
        class="not-first:mt-2.5"
      >
        <h2
          :id="`${headingId}-${day}`"
          class="sticky top-(--job-list-top) z-10 bg-default pt-3.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-sm leading-5 tracking-normal text-muted lg:px-4"
        >
          {{ label }}
        </h2>
        <ul>
          <!-- `scroll-mt` an der Zeile: Mit Tastatur angesteuert bleibt sie nicht unter dem Tag liegen. -->
          <li
            v-for="(job, i) in dayJobs"
            :key="job.id"
            class="*:scroll-mt-[calc(var(--job-list-top)+34px)]"
          >
            <NotificationJobRow
              :job="job"
              :divider="i < dayJobs.length - 1"
              :data-job="job.id"
              @click="$emit('select', job)"
            />
          </li>
        </ul>
      </section>
      <div
        v-if="hasOlder"
        class="px-4 pt-4"
      >
        <UButton
          label="Ältere laden"
          color="neutral"
          variant="outline"
          block
          :loading="loadingOlder"
          class="h-11 bg-transparent text-base font-semibold"
          @click="showOlder"
        />
      </div>
    </template>

    <AppEmptyState
      v-else-if="days"
      accent
      icon="i-ph-paper-plane-tilt"
      :title="filtered ? 'Nichts gefunden' : 'Noch nichts verschickt'"
      :description="filtered ? 'Zu diesem Filter gibt es keine Nachrichten.' : 'Hier stehen Push und E-Mails an Mitglieder.'"
    >
      <UButton
        v-if="filtered"
        label="Filter zurücksetzen"
        class="h-11 px-4 text-base font-bold"
        @click="$emit('resetFilter')"
      />
    </AppEmptyState>

    <AppEmptyState
      v-else-if="status === 'error'"
      role="alert"
      icon="i-ph-wifi-slash"
      title="Versand konnte nicht geladen werden"
      description="Prüfe deine Verbindung und versuche es noch einmal."
    >
      <UButton
        label="Erneut versuchen"
        class="h-11 px-4 text-base font-bold"
        @click="refresh()"
      />
    </AppEmptyState>

    <NotificationJobListSkeleton v-else />
  </div>
</template>
