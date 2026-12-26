<script setup lang="ts">
import type { RegistrationDetail, ViewableEvent } from '~~/shared/types/events'
import { isEventPublicDetail } from '~~/shared/utils/event/events'
import { isRegistrationLocked } from '~~/shared/utils/registration/registration'
import { guestRegistrationSummary, registrationSummary } from '~~/shared/utils/registration/registration-summary'

/** Zeile „Anmeldungen“: wer kommt, auf einen Blick. Ein Tipp öffnet alle; Gäste sehen nur Zahlen. */
const props = defineProps<{
  event: ViewableEvent
  /** Aus `useToday`, für „waren angemeldet“ */
  today: Date
}>()

const emit = defineEmits<{ open: [] }>()

const { user } = useUserSession()
const ownUserId = computed(() => user.value?.id ?? null)

const summary = computed<{ count: number | null, title: string, description: string | null, people: RegistrationDetail[] }>(() => {
  const { event, today: now } = props
  return isEventPublicDetail(event)
    ? { ...guestRegistrationSummary({ event, counts: event.registrationCounts, now }), people: [] }
    : registrationSummary({ event, registrations: event.registrations, ownUserId: ownUserId.value, now })
})

const isClosed = computed(() => isRegistrationLocked(props.event, props.today))

// Ohne Anmelde-Leiste fehlt Gästen deren „Einloggen“, mobil bliebe kein anderer Weg.
const loginTo = useLoginLink()
const showLogin = computed(() => isEventPublicDetail(props.event) && isClosed.value)

const canOpen = computed(() => !isEventPublicDetail(props.event) && props.event.registrations.length > 0)
</script>

<template>
  <section
    aria-label="Anmeldungen"
    class="border-y border-accented"
  >
    <AppListRow
      class="min-h-18"
      :title="summary.title"
      :description="summary.description ?? undefined"
      :aria-haspopup="canOpen ? 'dialog' : undefined"
      v-bind="canOpen ? { onClick: () => emit('open') } : {}"
    >
      <template #title>
        <span class="block font-display text-lg leading-6">
          <span
            v-if="summary.count !== null"
            class="font-bold"
            :class="isClosed ? 'text-muted' : 'text-(--status-positive)'"
          >{{ summary.count }}</span>
          {{ summary.title }}
        </span>
      </template>
      <template
        v-if="summary.people.length"
        #trailing
      >
        <span class="flex shrink-0">
          <RegistrationAvatar
            v-for="person in summary.people"
            :key="person.id"
            :person="person"
            :own="person.userId === ownUserId"
            class="-ms-1.5 size-10 border-2 border-(--ui-bg) text-xs first:ms-0"
          />
        </span>
      </template>
    </AppListRow>
    <div
      v-if="showLogin"
      class="px-4 pb-4"
    >
      <UButton
        label="Einloggen"
        :to="loginTo"
        color="neutral"
        variant="outline"
        block
        class="h-11 text-base font-bold"
      />
    </div>
  </section>
</template>
