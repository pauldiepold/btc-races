<script setup lang="ts">
import type { MemberAdminOverviewItem, MemberRegistrationItem } from '~~/shared/types/members'
import { atNoon, shortDateLabel } from '~~/shared/utils/calendar-day'
import { memberFacts, memberName } from '~~/shared/utils/member/member-list'
import { can } from '~~/shared/utils/member/permissions'
import { REGISTRATION_LIST_LABELS } from '~~/shared/utils/registration/registration-ui'

/** Alle Angaben und Anmeldungen eines Mitglieds. Je Person mit `:key` einhängen. */
const props = defineProps<{ member: MemberAdminOverviewItem }>()

defineEmits<{ rolesChanged: [] }>()

const open = defineModel<boolean>('open', { required: true })

const { user } = useUserSession()

const registrations = ref<MemberRegistrationItem[] | null>(null)
const loadFailed = ref(false)
let latestLoad = 0

async function load() {
  const request = ++latestLoad
  registrations.value = null
  loadFailed.value = false
  try {
    const loaded = await $fetch<MemberRegistrationItem[]>(`/api/admin/members/${props.member.id}/registrations`)
    if (request === latestLoad) registrations.value = loaded
  }
  catch {
    if (request === latestLoad) loadFailed.value = true
  }
}

watch(open, (isOpen) => {
  if (isOpen) load()
}, { immediate: true })

function registrationDetails({ eventDate, status }: MemberRegistrationItem) {
  return [eventDate && shortDateLabel(atNoon(eventDate)), REGISTRATION_LIST_LABELS[status]].filter(Boolean).join(' · ')
}
</script>

<template>
  <AppSheet
    v-model:open="open"
    :title="memberName(member)"
    :description="member.email"
  >
    <dl class="mt-3 text-[15px] leading-[22px]">
      <div
        v-for="fact in memberFacts(member)"
        :key="fact.label"
        class="flex gap-3 py-1.5"
      >
        <dt class="w-28 shrink-0 text-muted">
          {{ fact.label }}
        </dt>
        <dd class="min-w-0 flex-1 wrap-anywhere">
          {{ fact.value }}
        </dd>
      </div>
    </dl>

    <MemberRoles
      v-if="can(user, 'members.assign-roles')"
      :member="member"
      @changed="$emit('rolesChanged')"
    />

    <h3 class="mt-4 border-t border-accented pt-4 pb-1 text-lg">
      Anmeldungen <span
        v-if="registrations"
        class="font-medium text-muted"
      >{{ registrations.length }}</span>
    </h3>

    <ul
      v-if="registrations?.length"
      class="-mx-4 divide-y divide-accented"
    >
      <li
        v-for="registration in registrations"
        :key="registration.eventId"
      >
        <AppListRow
          :title="registration.eventName"
          :description="registrationDetails(registration)"
          :to="`/${registration.eventSlug}`"
        />
      </li>
    </ul>
    <p
      v-else-if="registrations"
      class="py-3 text-muted"
    >
      Keine Anmeldungen
    </p>
    <div
      v-else-if="loadFailed"
      role="alert"
      class="py-4 text-center"
    >
      <p class="mb-4 text-muted">
        Die Anmeldungen konnten nicht geladen werden.
      </p>
      <UButton
        label="Erneut versuchen"
        color="neutral"
        variant="outline"
        class="h-11 bg-transparent"
        @click="load"
      />
    </div>
    <!-- Höhe wie `AppListRow` mit zwei Zeilen -->
    <div
      v-else
      role="status"
      aria-label="Anmeldungen werden geladen"
      class="-mx-4 divide-y divide-accented"
    >
      <div
        v-for="i in Math.min(Math.max(member.registrationCount, 1), 5)"
        :key="i"
        class="flex h-17 flex-col justify-center gap-2.5 px-4"
      >
        <USkeleton class="h-[15px] w-[55%] rounded-sm" />
        <USkeleton class="h-3 w-[40%] rounded-sm" />
      </div>
    </div>
  </AppSheet>
</template>
