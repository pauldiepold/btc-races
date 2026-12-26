<script setup lang="ts">
import type { MemberAdminOverviewItem } from '~~/shared/types/members'
import { campaiRolesHint } from '~~/shared/utils/member/member-list'
import { ROLE_LABELS, type ClubRole } from '~~/shared/utils/member/permissions'

/** Rollen einer Person: aus Campai oder von Hand. Jede Änderung wird sofort gespeichert. */
const props = defineProps<{ member: MemberAdminOverviewItem }>()

const emit = defineEmits<{ changed: [] }>()

const { user, fetch: fetchSession } = useUserSession()

const SOURCES = [
  { value: 'campai', label: 'Aus Campai' },
  { value: 'manual', label: 'Von Hand' },
] as const
const ROLES: ClubRole[] = ['board', 'coach']

/** Was die Schalter zeigen. Scheitert das Speichern, zurück auf `saved`. */
const override = ref(props.member.rolesOverride)
let saved = props.member.rolesOverride
const saveFailed = ref(false)

// Nacheinander speichern, sonst könnte eine ältere Auswahl die neuere überschreiben.
let queue = Promise.resolve()
let latest = 0

function save(roles: ClubRole[] | null) {
  const change = ++latest
  override.value = roles
  saveFailed.value = false
  queue = queue.then(async () => {
    try {
      await $fetch(`/api/admin/members/${props.member.id}/roles`, { method: 'PUT', body: { roles } })
      saved = roles
      emit('changed')
      if (props.member.id === user.value?.id) await fetchSession()
    }
    catch {
      if (change !== latest) return
      override.value = saved
      saveFailed.value = true
    }
  })
}

const source = computed({
  get: () => override.value ? 'manual' : 'campai',
  // Von Hand beginnt mit dem, was bisher galt.
  set: value => save(value === 'manual' ? props.member.campaiRoles : null),
})

const hint = computed(() => override.value
  ? `${campaiRolesHint(props.member)}. Der Sync ändert die Rollen von Hand nicht.`
  : campaiRolesHint(props.member))

function toggle(role: ClubRole, on: boolean) {
  const others = (override.value ?? []).filter(other => other !== role)
  save(on ? [...others, role] : others)
}
</script>

<template>
  <section class="mt-4 border-t border-accented pt-4">
    <h3 class="pb-2.5 text-lg">
      Rollen
    </h3>
    <AppSegmentedControl
      v-model="source"
      label="Woher die Rollen kommen"
      :options="SOURCES"
      class="*:flex-1"
    />
    <div
      v-if="override"
      class="mt-2"
    >
      <AppSwitchRow
        v-for="role in ROLES"
        :key="role"
        :label="ROLE_LABELS[role]"
        :model-value="override.includes(role)"
        @update:model-value="toggle(role, $event)"
      />
    </div>
    <p class="mt-2 text-sm text-muted">
      {{ hint }}
    </p>
    <UAlert
      v-if="saveFailed"
      role="alert"
      color="error"
      variant="soft"
      title="Die Rollen konnten nicht gespeichert werden."
      class="mt-3"
    />
  </section>
</template>
