<script setup lang="ts">
import type { BadgeColor } from '~~/shared/utils/registration-ui'

definePageMeta({ title: 'Profil' })

const { session } = useUserSession()
const user = computed(() => session.value?.user)
const colorMode = useColorMode()

const { isInstalledPwa, init: initPush } = usePushNotifications()
onMounted(() => initPush())

const isAdmin = computed(() => user.value?.role === 'admin' || user.value?.role === 'superuser')
const isSuperuser = computed(() => user.value?.role === 'superuser')

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  superuser: 'Superuser',
}

const ROLE_COLORS: Record<string, BadgeColor> = {
  admin: 'primary',
  superuser: 'warning',
}

const avatarUrlLarge = computed(() => user.value?.avatarUrl ? `${user.value.avatarUrl}?size=large` : undefined)
const avatarAlt = computed(() => `${user.value?.firstName ?? ''} ${user.value?.lastName ?? ''}`)

const logout = useLogout()

const rowClass = 'flex items-center gap-3 px-4 py-3.5 text-sm text-default transition-colors'
const linkClass = `${rowClass} hover:text-(--accent-text) hover:bg-primary/10`
</script>

<template>
  <UContainer class="py-10 lg:py-14 max-w-3xl">
    <div class="flex items-center gap-5 mb-10">
      <UAvatar
        :src="avatarUrlLarge"
        :alt="avatarAlt"
        :ui="{ root: 'ring-2 ring-primary shrink-0' }"
        size="3xl"
      />

      <div class="min-w-0 space-y-1.5">
        <p class="font-display font-semibold text-highlighted text-2xl leading-snug">
          {{ user?.firstName }} {{ user?.lastName }}
        </p>
        <p class="text-sm text-muted break-all">
          {{ user?.email }}
        </p>
        <div class="flex flex-wrap items-center gap-2 pt-0.5">
          <UBadge
            v-if="user?.role && user.role !== 'member'"
            :color="ROLE_COLORS[user.role]"
            variant="subtle"
          >
            {{ ROLE_LABELS[user.role] }}
          </UBadge>
          <UBadge
            v-for="section in user?.sections"
            :key="section"
            color="neutral"
            variant="subtle"
            size="sm"
          >
            {{ section }}
          </UBadge>
        </div>
      </div>
    </div>

    <div class="rounded-sm border border-default divide-y divide-default overflow-hidden">
      <NuxtLink
        to="/profil/benachrichtigungen"
        :class="linkClass"
      >
        <UIcon
          name="i-ph-bell-bold"
          class="size-5 text-muted shrink-0"
        />
        <span class="flex-1">Benachrichtigungen</span>
        <UIcon
          name="i-ph-caret-right-bold"
          class="size-4 text-muted"
        />
      </NuxtLink>

      <div class="flex items-center gap-3 px-4 py-3">
        <UIcon
          :name="colorMode.value === 'dark' ? 'i-ph-moon-bold' : 'i-ph-sun-bold'"
          class="size-5 text-muted shrink-0"
        />
        <span class="text-sm text-default flex-1">Darstellung</span>
        <div class="flex items-center rounded-sm bg-accented p-0.5">
          <button
            class="px-3 py-1.5 text-xs rounded-md font-medium transition-colors cursor-pointer"
            :class="colorMode.value === 'light' ? 'bg-default text-highlighted shadow-sm' : 'text-muted hover:text-default'"
            @click="colorMode.preference = 'light'"
          >
            Hell
          </button>
          <button
            class="px-3 py-1.5 text-xs rounded-md font-medium transition-colors cursor-pointer"
            :class="colorMode.value === 'dark' ? 'bg-default text-highlighted shadow-sm' : 'text-muted hover:text-default'"
            @click="colorMode.preference = 'dark'"
          >
            Dunkel
          </button>
        </div>
      </div>

      <NuxtLink
        v-if="isAdmin"
        to="/admin"
        :class="linkClass"
      >
        <UIcon
          name="i-ph-shield-check-bold"
          class="size-5 text-muted shrink-0"
        />
        <span class="flex-1">Admin</span>
        <UIcon
          name="i-ph-caret-right-bold"
          class="size-4 text-muted"
        />
      </NuxtLink>

      <NuxtLink
        v-if="isSuperuser"
        to="/superuser/notifications"
        :class="linkClass"
      >
        <UIcon
          name="i-ph-key-bold"
          class="size-5 text-muted shrink-0"
        />
        <span class="flex-1">Superuser</span>
        <UIcon
          name="i-ph-caret-right-bold"
          class="size-4 text-muted"
        />
      </NuxtLink>

      <NuxtLink
        v-if="!isInstalledPwa"
        to="/installieren"
        :class="linkClass"
      >
        <UIcon
          name="i-ph-device-mobile-bold"
          class="size-5 text-muted shrink-0"
        />
        <span class="flex-1">App installieren</span>
        <UIcon
          name="i-ph-caret-right-bold"
          class="size-4 text-muted"
        />
      </NuxtLink>

      <a
        href="https://app.campai.com/pt/9a0cd/rooms/room/68824da1b5ee20b6a537866d/channel"
        target="_blank"
        rel="noopener noreferrer"
        :class="linkClass"
      >
        <UIcon
          name="i-ph-question-bold"
          class="size-5 text-muted shrink-0"
        />
        <span class="flex-1">Fragen oder Probleme?</span>
        <UIcon
          name="i-ph-arrow-up-right-bold"
          class="size-4 text-muted"
        />
      </a>

      <button
        :class="[rowClass, 'w-full cursor-pointer hover:text-error hover:bg-error/10']"
        @click="logout"
      >
        <UIcon
          name="i-ph-sign-out-bold"
          class="size-5 shrink-0"
        />
        Ausloggen
      </button>
    </div>
  </UContainer>
</template>
