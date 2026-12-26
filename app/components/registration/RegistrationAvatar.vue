<script setup lang="ts">
import type { RegistrationStatus } from '~~/shared/utils/registration/registration'
import { REGISTRATION_STATUS_CLASSES } from '~~/shared/utils/registration/registration-ui'

/** Profilbild, sonst Initialen; die eigenen in der Farbe des Status. Größe per `class`. */
defineProps<{
  person: { firstName: string | null, lastName: string | null, avatarUrl: string | null, status?: RegistrationStatus }
  own?: boolean
}>()
</script>

<template>
  <!-- Der Name steht immer daneben. -->
  <UAvatar
    aria-hidden="true"
    :src="person.avatarUrl ?? undefined"
    :alt="[person.firstName, person.lastName].filter(Boolean).join(' ')"
    :class="own && person.status ? REGISTRATION_STATUS_CLASSES[person.status] : 'bg-(--ui-border) text-default'"
    :ui="{ fallback: 'font-bold text-inherit' }"
  />
</template>
