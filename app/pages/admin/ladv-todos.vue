<script setup lang="ts">
import type { LadvTodo } from '~~/shared/types/events'
import { deadlineCountdown, deadlineUrgency, type DeadlineUrgency } from '~~/shared/utils/deadlines'
import { ladvMeldungLinks } from '~~/shared/utils/ladv'
import { groupLadvTodos, ladvTodoSteps, nextLadvTodo } from '~~/shared/utils/ladv-todos'

definePageMeta({ title: 'LADV-Todos', layout: 'subpage' })

useHead({ title: 'LADV-Todos | Berlin Track Club' })

const back = useBackLink({ to: '/profil', label: 'Profil' })

const { loaded, todos, today, status, refresh, reloadAfterSave } = useLadvTodos()
const groups = computed(() => todos.value && groupLadvTodos(todos.value))
const headingId = useId()

const DEADLINE_CLASSES: Record<DeadlineUrgency, string> = {
  expired: 'font-semibold text-error',
  soon: 'font-semibold text-warning',
  normal: 'text-muted',
  none: '',
}

const personName = (todo: LadvTodo) => [todo.firstName, todo.lastName].filter(Boolean).join(' ') || 'Unbekannt'

// ─── Coach-Ansicht ────────────────────────────────────────────────────────────
const coachTodo = ref<LadvTodo | null>(null)
const coachOpen = ref(false)
/** Reihenfolge der Zeilen beim Antippen. */
let shown: number[] = []

async function openCoach(todo: LadvTodo) {
  coachTodo.value = todo
  shown = groups.value?.flatMap(group => group.todos.map(t => t.registrationId)) ?? []
  // Die Coach-Ansicht erst für diese Person einhängen, dann öffnen.
  await nextTick()
  coachOpen.value = true
}

const topBar = useTemplateRef('topBar')
const list = useTemplateRef<HTMLElement>('list')

/** Zurück zur angetippten Zeile. Ist ihr Todo erledigt, zur nächsten, sonst zum Titel. */
function coachReturnFocus() {
  const tapped = coachTodo.value!.registrationId
  const open = todos.value?.map(todo => todo.registrationId) ?? []
  const target = open.includes(tapped) ? tapped : nextLadvTodo(shown, tapped, open)
  return list.value?.querySelector<HTMLElement>(`[data-registration="${target}"]`) ?? topBar.value?.focusTarget()
}

await loaded
</script>

<template>
  <div>
    <AppTopBar
      ref="topBar"
      title="LADV-Todos"
      large-title
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />

    <!-- Den Leerraum für Navigation und sicheren Rand bringt app.vue mit. -->
    <div class="mx-auto w-full max-w-(--app-column-width) lg:pb-14">
      <!-- Ändern sich Höhen, `RegistrationLadvTodosSkeleton` nachziehen. -->
      <div
        v-if="groups?.length"
        ref="list"
      >
        <section
          v-for="{ event, todos: eventTodos } in groups"
          :key="event.eventId"
          :aria-labelledby="`${headingId}-${event.eventId}`"
          class="pb-1 not-first:mt-3 not-first:border-t not-first:border-accented"
        >
          <div class="relative flex gap-3.5 px-4 pt-4.5">
            <EventDayColumn
              :date="event.eventDate"
              :today="today"
              show-month
              class="w-10"
            />
            <div class="min-w-0 flex-1 pb-1">
              <h2
                :id="`${headingId}-${event.eventId}`"
                class="text-[17px] leading-[23px] tracking-normal wrap-break-word"
              >
                <!-- Die Tippfläche reicht über den ganzen Kopf, der LADV-Button liegt darüber. -->
                <NuxtLink
                  :to="`/${event.eventId}`"
                  class="outline-none after:absolute after:inset-0 hover:underline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
                >{{ event.eventName }}</NuxtLink>
              </h2>
              <p
                v-if="event.registrationDeadline"
                class="mt-0.5 text-sm leading-5"
                :class="DEADLINE_CLASSES[deadlineUrgency(event.registrationDeadline, today)]"
              >
                Meldeschluss {{ deadlineCountdown(event.registrationDeadline, today) }}
              </p>
            </div>
            <UButton
              v-if="event.ladvId"
              :to="ladvMeldungLinks(event.ladvId).entry"
              target="_blank"
              label="LADV"
              :aria-label="`LADV-Meldung für ${event.eventName} (öffnet in neuem Tab)`"
              trailing-icon="i-ph-arrow-up-right"
              color="neutral"
              variant="outline"
              class="relative h-9 shrink-0 self-start bg-transparent font-semibold after:absolute after:-inset-1"
            />
          </div>

          <ul>
            <li
              v-for="(todo, i) in eventTodos"
              :key="todo.registrationId"
              class="*:gap-3.5"
            >
              <!-- Die Trennlinie beginnt am Text. -->
              <AppListRow
                :title="personName(todo)"
                :data-registration="todo.registrationId"
                aria-haspopup="dialog"
                :class="{ 'before:absolute before:top-0 before:right-4 before:left-17.5 before:h-px before:bg-(--ui-border-accented)': i }"
                @click="openCoach(todo)"
              >
                <template #leading>
                  <RegistrationAvatar
                    :person="todo"
                    class="size-10 text-sm"
                  />
                </template>
                <span
                  v-for="step in ladvTodoSteps(todo.diff)"
                  :key="step.type"
                  class="block text-sm text-muted"
                ><span
                  class="font-semibold"
                  :class="step.type === 'remove' ? 'text-(--status-negative)' : 'text-default'"
                >{{ step.action }}</span> {{ step.text }}</span>
              </AppListRow>
            </li>
          </ul>
        </section>
      </div>

      <AppEmptyState
        v-else-if="groups"
        accent
        icon="i-ph-check-circle"
        title="Alles gemeldet"
        description="In LADV ist nichts zu tun."
      />

      <AppEmptyState
        v-else-if="status === 'error'"
        role="alert"
        icon="i-ph-wifi-slash"
        title="LADV-Todos konnten nicht geladen werden"
        description="Prüfe deine Verbindung und versuche es noch einmal."
      >
        <UButton
          label="Erneut versuchen"
          class="h-11 px-4 text-base font-bold"
          @click="refresh()"
        />
      </AppEmptyState>

      <RegistrationLadvTodosSkeleton v-else />
    </div>

    <RegistrationCoachSheet
      v-if="coachTodo"
      :key="coachTodo.registrationId"
      v-model:open="coachOpen"
      :registration-id="coachTodo.registrationId"
      :person="coachTodo"
      :event-name="coachTodo.eventName"
      :reload="reloadAfterSave"
      :return-focus="coachReturnFocus"
    />
  </div>
</template>
