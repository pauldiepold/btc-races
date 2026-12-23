<script setup lang="ts">
const { user, session } = useUserSession()
const isOpen = ref(false)

const isAdmin = computed(() => session.value?.user?.role === 'admin' || session.value?.user?.role === 'superuser')
const avatarUrlSmall = computed(() => user.value?.avatarUrl ?? undefined)
const avatarAlt = computed(() => `${user.value?.firstName ?? ''} ${user.value?.lastName ?? ''}`)
const isSuperuser = computed(() => session.value?.user?.role === 'superuser')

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

            <!-- Profil + Admin-Links -->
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
              <NuxtLink
                v-if="isAdmin"
                to="/admin"
                class="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-default hover:text-(--accent-text) hover:bg-primary/10 transition-colors"
                @click="isOpen = false"
              >
                <UIcon
                  name="i-ph-shield-check-bold"
                  class="size-5 shrink-0"
                />
                Admin
              </NuxtLink>
              <NuxtLink
                v-if="isSuperuser"
                to="/superuser/notifications"
                class="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-default hover:text-(--accent-text) hover:bg-primary/10 transition-colors"
                @click="isOpen = false"
              >
                <UIcon
                  name="i-ph-key-bold"
                  class="size-5 shrink-0"
                />
                Superuser
              </NuxtLink>
            </div>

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
