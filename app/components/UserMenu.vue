<script setup lang="ts">
import { ADMIN_PAGES, canOpenPath } from '~~/shared/utils/admin-pages'

const { user, session } = useUserSession()
const isOpen = ref(false)

const isAdmin = computed(() => session.value?.user?.role === 'admin' || session.value?.user?.role === 'superuser')
const avatarUrlSmall = computed(() => user.value?.avatarUrl ?? undefined)
const avatarAlt = computed(() => `${user.value?.firstName ?? ''} ${user.value?.lastName ?? ''}`)

const ADMIN_PAGE_ICONS: Record<typeof ADMIN_PAGES[number]['path'], string> = {
  '/admin/ladv-todos': 'i-ph-list-checks-bold',
  '/admin/orte': 'i-ph-map-pin-bold',
  '/admin/mitglieder': 'i-ph-users-bold',
  '/admin/versand': 'i-ph-paper-plane-tilt-bold',
  '/admin/system': 'i-ph-gear-bold',
}
const adminPages = computed(() => ADMIN_PAGES.filter(page => canOpenPath(page.path, user.value?.role)))

const loginTo = useLoginLink()

const trigger = useTemplateRef('trigger')
const triggerElement = () => trigger.value?.$el as HTMLElement | undefined

const logoutOpen = ref(false)

function openLogout() {
  isOpen.value = false
  logoutOpen.value = true
}
</script>

<template>
  <AuthState v-slot="{ loggedIn }">
    <template v-if="!loggedIn">
      <!-- Desktop: Login-Button direkt in der Header-Leiste -->
      <UButton
        :to="loginTo"
        icon="i-ph-sign-in-bold"
        label="Login"
        color="primary"
        variant="soft"
        class="text-(--accent-text)"
        @click.exact="showLoginField"
      />
    </template>
    <div v-if="loggedIn">
      <UPopover
        v-model:open="isOpen"
        :content="{ align: 'end', side: 'bottom', sideOffset: 10 }"
      >
        <UButton
          ref="trigger"
          color="neutral"
          variant="ghost"
          size="lg"
          class="group data-[state=open]:bg-elevated"
        >
          <template #leading>
            <UAvatar
              :src="avatarUrlSmall"
              :alt="avatarAlt"
              size="md"
              :class="{ 'ring ring-primary': isAdmin }"
            />
          </template>
          <span class="font-display font-semibold tracking-tight">{{ user?.firstName }}</span>
          <template #trailing>
            <UIcon
              :name="isOpen ? 'i-ph-caret-up-bold' : 'i-ph-caret-down-bold'"
              class="size-5 text-(--accent-text) transition-transform duration-200"
            />
          </template>
        </UButton>

        <template #content>
          <div class="w-72 overflow-hidden">
            <!-- Yellow accent stripe -->
            <div class="h-0.5 bg-primary" />

            <!-- User card -->
            <div class="px-4 py-4 flex items-center gap-4">
              <UAvatar
                :src="avatarUrlSmall"
                :alt="avatarAlt"
                size="2xl"
                class="shrink-0"
                :class="{ 'ring-2 ring-primary': isAdmin }"
              />
              <div class="min-w-0">
                <p class="font-display font-semibold text-highlighted text-base leading-snug truncate">
                  {{ user?.firstName }} {{ user?.lastName }}
                </p>
                <p class="text-xs text-muted truncate mt-0.5">
                  {{ user?.email }}
                </p>
              </div>
            </div>

            <div class="h-px bg-border mx-4" />

            <!-- Profil -->
            <div class="p-2">
              <NuxtLink
                to="/profil"
                class="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-default hover:text-(--accent-text) hover:bg-primary/10 transition-colors"
                @click="isOpen = false"
              >
                <UIcon
                  name="i-ph-user-circle-bold"
                  class="size-5 shrink-0"
                />
                Profil
              </NuxtLink>
              <NuxtLink
                to="/profil/benachrichtigungen"
                class="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-default hover:text-(--accent-text) hover:bg-primary/10 transition-colors"
                @click="isOpen = false"
              >
                <UIcon
                  name="i-ph-bell-bold"
                  class="size-5 shrink-0"
                />
                Benachrichtigungen
              </NuxtLink>
            </div>

            <!-- Verwaltung -->
            <template v-if="adminPages.length">
              <div class="h-px bg-border mx-4" />
              <div class="p-2">
                <NuxtLink
                  v-for="page in adminPages"
                  :key="page.path"
                  :to="page.path"
                  class="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-default hover:text-(--accent-text) hover:bg-primary/10 transition-colors"
                  @click="isOpen = false"
                >
                  <UIcon
                    :name="ADMIN_PAGE_ICONS[page.path]"
                    class="size-5 shrink-0"
                  />
                  <span class="flex-1">{{ page.label }}</span>
                  <RegistrationLadvTodoCount v-if="page.path === '/admin/ladv-todos'" />
                </NuxtLink>
              </div>
            </template>

            <div class="h-px bg-border mx-4" />

            <!-- Darstellung -->
            <div class="space-y-2.5 px-4 py-3">
              <div class="flex items-center gap-3 px-1">
                <UIcon
                  name="i-ph-sun-bold"
                  class="size-5 shrink-0"
                />
                <span class="text-sm text-default">Darstellung</span>
              </div>
              <AppColorModeSelect />
            </div>

            <div class="h-px bg-border mx-4" />

            <!-- Logout -->
            <div class="p-2">
              <button
                class="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-default hover:text-error hover:bg-error/10 transition-colors cursor-pointer"
                @click="openLogout"
              >
                <UIcon
                  name="i-ph-sign-out-bold"
                  class="size-5 shrink-0"
                />
                Ausloggen
              </button>
            </div>
          </div>
        </template>
      </UPopover>

      <LogoutConfirm
        v-model:open="logoutOpen"
        :return-focus="triggerElement"
      />
    </div>
  </AuthState>
</template>
