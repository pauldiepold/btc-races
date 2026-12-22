<script setup lang="ts">
import type { EventResponse, RegistrationDetail } from '~~/shared/types/events'
import { isEventPublicDetail } from '~~/shared/utils/events'
import { isRegistrationLocked } from '~~/shared/utils/registration'
import { guestRegistrationSummary, registrationSummary } from '~~/shared/utils/registration-summary'

/** Zeile „Anmeldungen“: wer kommt, auf einen Blick. Ein Tipp öffnet alle; Gäste sehen nur Zahlen. */
const props = defineProps<{ event: EventResponse }>()

const emit = defineEmits<{ open: [] }>()

const { user } = useUserSession()
const ownUserId = computed(() => user.value?.id ?? null)

const summary = computed<{ title: string, description: string | null, people: RegistrationDetail[] }>(() => {
  const { event } = props
  return isEventPublicDetail(event)
    ? { ...guestRegistrationSummary({ event, counts: event.registrationCounts }), people: [] }
    : registrationSummary({ event, registrations: event.registrations, ownUserId: ownUserId.value })
})

// Ohne Anmelde-Leiste fehlt Gästen deren „Einloggen“, mobil bliebe kein anderer Weg.
const loginTo = useLoginLink()
const showLogin = computed(() => isEventPublicDetail(props.event) && isRegistrationLocked(props.event))

const canOpen = computed(() => !isEventPublicDetail(props.event) && props.event.registrations.length > 0)
</script>

<template>
  <section
    aria-label="Anmeldungen"
    class="border-y border-default"
  >
    <AppListRow
      class="min-h-17"
      :title="summary.title"
      :description="summary.description ?? undefined"
      :aria-haspopup="canOpen ? 'dialog' : undefined"
      v-bind="canOpen ? { onClick: () => emit('open') } : {}"
    >
      <template #leading>
        <span
          v-if="summary.people.length"
          class="flex shrink-0"
        >
          <RegistrationAvatar
            v-for="person in summary.people"
            :key="person.id"
            :person="person"
            :own="person.userId === ownUserId"
            class="-ms-1.5 size-9 border-2 border-(--ui-bg) text-xs first:ms-0"
          />
        </span>
        <span
          v-else
          class="grid size-10 shrink-0 place-items-center rounded-full bg-(--ui-border)"
        >
          <UIcon
            name="i-ph-users"
            class="size-5 text-muted"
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
