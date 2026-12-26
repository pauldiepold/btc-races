<script setup lang="ts">
import type { ViewableEvent } from '~~/shared/types/events'
import { createAnswerSaver } from '~~/shared/utils/registration/answer-saver'
import { eventTypeCapabilities } from '~~/shared/utils/event/event-types/capabilities'
import { isEventPublicDetail } from '~~/shared/utils/event/events'
import { isCommitment, type RegistrationStatus } from '~~/shared/utils/registration/registration'
import { registrationBarState, type RegistrationBarAction } from '~~/shared/utils/registration/registration-bar'
import { REGISTRATION_STATUS_CLASSES } from '~~/shared/utils/registration/registration-ui'

/**
 * Anmelde-Leiste: eigener Status und passende Aktion, mobil schwebend über der
 * Navigation, am Desktop am unteren Rand der Spalte. Muss direkt in der Spalte
 * liegen, sonst klebt sie dort nicht. Bringt mobil ihren Leerraum am Seitenende mit.
 */
const props = defineProps<{
  /** `null`, solange das Event lädt. */
  event: ViewableEvent | null
  /** Aus `useToday`, für Meldeschluss und vergangene Events */
  today: Date
  /** Lädt das Event neu; `false`, wenn das nicht ging. */
  reload: () => Promise<boolean>
}>()

const emit = defineEmits<{
  /** Anmelden, ändern oder neu anmelden */
  action: []
}>()

const toast = useToast()
const { loggedIn, user } = useUserSession()
const { visible: navVisible, typing } = useNavBarVisibility()

const detail = computed(() => props.event && !isEventPublicDetail(props.event) ? props.event : null)
const ownRegistration = computed(() =>
  detail.value?.registrations.find(r => r.userId === user.value?.id) ?? null,
)

// ─── Direkte Antwort ──────────────────────────────────────────────────────────
/** Gerade gegebene Antwort, bis die Seite sie kennt. */
const answer = ref<RegistrationStatus | null>(null)
let createdId: number | null = null

async function saveAnswer(status: RegistrationStatus) {
  const id = ownRegistration.value?.id ?? createdId
  if (id !== null) {
    await $fetch(`/api/registrations/${id}`, { method: 'PATCH', body: { status } })
  }
  else {
    const created = await $fetch<{ id: number }>(`/api/events/${props.event!.id}/registrations`, {
      method: 'POST',
      body: { status },
    })
    createdId = created.id
  }
  if (status === 'registered') remindOfOrganiser()
}

/** „Angemeldet“ klingt, als wäre alles erledigt. Beim Veranstalter ist man es damit noch nicht. */
function remindOfOrganiser() {
  const { type, ladvData, announcementLink } = props.event!
  if (!eventTypeCapabilities[type].requiresExternalRegistration) return
  // Importierte Wettkämpfe haben nur den Link zu LADV.
  const link = ladvData?.url || announcementLink
  toast.add({
    id: 'organiser-reminder',
    title: 'Auch beim Veranstalter angemeldet?',
    description: 'Das musst du selbst machen, die App meldet dich dort nicht an.',
    duration: 8000,
    actions: link
      ? [{ label: 'Zur Ausschreibung', to: link, target: '_blank', color: 'neutral', variant: 'outline' }]
      : undefined,
  })
}

const saver = createAnswerSaver<RegistrationStatus>({
  stored: () => ownRegistration.value?.status ?? null,
  save: saveAnswer,
  reload: () => props.reload(),
  show: (status) => { answer.value = status },
  onError: error => toast.add({ title: answerErrorMessage(error), color: 'error' }),
})
watch(() => props.event, saver.release)

function choose(status: RegistrationStatus) {
  if (isCommitment(answer.value ?? ownRegistration.value?.status ?? null, status)) glow()
  saver.choose(status)
}

// ─── Aufleuchten ──────────────────────────────────────────────────────────────
const glowLayer = useTemplateRef<HTMLElement>('glowLayer')

/**
 * Die Leiste leuchtet nach einer eigenen Zusage kurz gelb auf. Nur vom Auslöser aufrufen,
 * nie beim Wechsel des Status: Der ändert sich auch beim Laden und nach einem Fehler.
 */
function glow({ delay = 0 } = {}) {
  if (prefersReducedMotion()) return
  glowLayer.value?.animate([
    { opacity: 0, easing: 'ease-out' },
    { opacity: 0.4, offset: 0.18, easing: 'ease-out' },
    { opacity: 0 },
  ], { duration: 750, delay })
}

// ─── Zustand ──────────────────────────────────────────────────────────────────
const state = computed(() => registrationBarState({
  event: props.event,
  registration: answer.value
    ? { status: answer.value, wishDisciplines: [] }
    : ownRegistration.value,
  user: detail.value ? user.value : null,
  now: props.today,
}))

// Mit der Tabulatortaste angesteuerte Elemente sollen nicht hinter der Leiste landen.
useHead({
  htmlAttrs: { class: () => state.value.kind === 'hidden' ? '' : 'lg:scroll-pb-24' },
})

const loginTo = useLoginLink()

// Ziel der Fokus-Rückgabe, wenn das Sheet schließt: der aktuelle Button, sonst die Leiste.
const actionButton = useTemplateRef('actionButton')
const bar = useTemplateRef<HTMLElement>('bar')
defineExpose({
  glow,
  focusTarget: () => (actionButton.value?.$el as HTMLElement | undefined) ?? bar.value,
})

const ACTION_LABELS: Record<RegistrationBarAction, string> = {
  'login': 'Einloggen',
  'register': 'Anmelden',
  'edit': 'Ändern',
  'register-again': 'Neu anmelden',
}

const ANSWER_LOOK: Partial<Record<RegistrationStatus, { icon: string, grow: string }>> = {
  registered: { icon: 'i-ph-check-circle-fill', grow: 'grow-5' },
  yes: { icon: 'i-ph-check-circle-fill', grow: 'grow-3' },
  maybe: { icon: 'i-ph-question-fill', grow: 'grow-5' },
  no: { icon: 'i-ph-x-circle-fill', grow: 'grow-3' },
}

const STATUS_LOOK = {
  'registered': { icon: 'i-ph-check-circle-fill', surface: 'floating-positive', text: 'text-(--status-positive)' },
  'canceled': { icon: 'i-ph-x-circle-fill', surface: 'floating-negative', text: 'text-(--status-negative)' },
  'canceled-expired': { icon: 'i-ph-x-circle-fill', surface: 'floating-negative', text: 'text-(--status-negative)' },
  'expired': { icon: 'i-ph-clock', surface: '', text: 'text-muted' },
}
</script>

<template>
  <template v-if="state.kind !== 'hidden'">
    <!-- Höhe der Leiste; den Platz für Navigation und sicheren Rand hält app.vue frei. -->
    <div
      aria-hidden="true"
      class="h-14 lg:hidden"
    />

    <!-- Gäste haben keine Navigation, die Leiste sitzt dort ganz unten. -->
    <AppFloating
      :raised="loggedIn && navVisible"
      :away="typing"
      class="z-30 px-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))] lg:sticky lg:bottom-6 lg:mt-8 lg:px-4"
    >
      <div
        v-if="state.kind === 'loading'"
        aria-hidden="true"
        class="floating-surface flex h-14 w-full items-center justify-between rounded-full py-[5px] pr-[5px] pl-[18px]"
      >
        <USkeleton class="h-3.5 w-[150px]" />
        <USkeleton class="h-11 w-28 rounded-full" />
      </div>

      <section
        v-else
        ref="bar"
        tabindex="-1"
        aria-label="Deine Anmeldung"
        class="pointer-events-auto relative w-full max-w-(--app-column-width) outline-none"
      >
        <!-- Direkte Antwort -->
        <div
          v-if="state.kind === 'answer'"
          class="floating-surface flex h-14 items-center gap-1.5 rounded-full p-[5px]"
          :class="state.question ? 'pl-4' : ''"
        >
          <span
            v-if="state.question"
            class="mr-1 shrink-0 text-[15px] font-semibold"
          >{{ state.question }}</span>
          <button
            v-for="option in state.answers"
            :key="option.status"
            type="button"
            :aria-pressed="option.selected"
            class="flex h-11 items-center justify-center gap-1.5 rounded-full px-1.5 font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
            :class="[
              ANSWER_LOOK[option.status]?.grow,
              state.question ? 'basis-0' : 'basis-auto',
              option.selected ? REGISTRATION_STATUS_CLASSES[option.status] : 'bg-(--floating-control) text-default',
            ]"
            @click="choose(option.status)"
          >
            <UIcon
              v-if="option.selected && ANSWER_LOOK[option.status]"
              :name="ANSWER_LOOK[option.status]!.icon"
              class="size-5 shrink-0"
            />
            {{ option.label }}
          </button>
        </div>

        <!-- Einladung mit Hauptaktion -->
        <div
          v-else-if="'urgent' in state"
          class="floating-surface flex h-14 items-center gap-2 rounded-full py-[5px] pr-[5px] pl-[18px]"
        >
          <!-- Zwei Zeilen: Einzeilig abgeschnitten fehlte bei 360 px gerade die Restzeit. -->
          <p
            class="line-clamp-2 min-w-0 flex-1 text-sm leading-tight font-semibold text-balance"
            :class="state.urgent ? 'text-(--status-tentative)' : ''"
          >
            {{ state.text }}
          </p>
          <UButton
            ref="actionButton"
            :label="ACTION_LABELS[state.action]"
            :to="state.action === 'login' ? loginTo : undefined"
            class="h-11 shrink-0 rounded-full px-[18px] text-base font-bold"
            @click="state.action !== 'login' && emit('action')"
          />
        </div>

        <!-- Kein Startpass -->
        <div
          v-else-if="state.kind === 'no-startpass'"
          class="floating-surface flex h-14 items-center gap-2 rounded-full pr-[18px] pl-4 leading-[1.3]"
        >
          <UIcon
            name="i-ph-warning-circle"
            class="size-[22px] shrink-0"
          />
          <div class="min-w-0">
            <p class="truncate text-[15px] font-semibold">
              {{ state.text }}
            </p>
            <p class="truncate text-sm text-muted">
              {{ state.detail }}
            </p>
          </div>
        </div>

        <!-- Status -->
        <div
          v-else
          class="floating-surface flex h-12 items-center gap-2 rounded-full pl-3.5"
          :class="[STATUS_LOOK[state.kind].surface, state.action ? 'pr-[3px]' : 'pr-[18px]']"
        >
          <UIcon
            :name="STATUS_LOOK[state.kind].icon"
            class="size-5 shrink-0"
            :class="STATUS_LOOK[state.kind].text"
          />
          <p class="min-w-0 flex-1 truncate text-sm font-semibold">
            <span :class="state.kind === 'expired' ? '' : STATUS_LOOK[state.kind].text">{{ state.text }}</span>
            <template v-if="state.detail">
              · {{ state.detail }}
            </template>
          </p>
          <UButton
            v-if="state.action"
            ref="actionButton"
            :label="ACTION_LABELS[state.action]"
            color="neutral"
            variant="link"
            class="h-11 shrink-0 rounded-full px-2.5 text-base font-bold text-default"
            @click="emit('action')"
          />
        </div>

        <span
          ref="glowLayer"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 rounded-full bg-primary opacity-0"
        />
      </section>
    </AppFloating>
  </template>
</template>
