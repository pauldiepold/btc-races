<script setup lang="ts">
import { activeNavTab } from '~~/shared/utils/nav'

const route = useRoute()
const currentTab = computed(() => activeNavTab(route.path))
const desktopNavItems = computed(() =>
  NAV_ITEMS.filter(i => i.tab !== 'profil').map(i => ({
    label: i.label,
    to: i.to,
    icon: i.icon,
    active: currentTab.value === i.tab,
    // Gelb ist auf Weiß nicht lesbar.
    ...(currentTab.value === i.tab && { class: 'text-(--accent-text)', ui: { linkLeadingIcon: 'text-(--accent-text)' } }),
  })),
)
</script>

<template>
  <UHeader
    title="Berlin Track Club"
    :toggle="false"
    class="pt-[env(safe-area-inset-top)]"
  >
    <template #title>
      <div class="group flex items-center gap-6">
        <UIcon
          name="i-btc-logo"
          alt="BTC Logo"
          class="size-14 text-yellow-500 transform transition-transform duration-300 group-hover:scale-110"
        />
        <span class="font-display font-semibold">Berlin Track Club</span>
      </div>
    </template>

    <AuthState v-slot="{ loggedIn }">
      <UNavigationMenu
        v-if="loggedIn"
        :items="desktopNavItems"
        variant="link"
      />
    </AuthState>

    <template #right>
      <AuthState v-slot="{ loggedIn }">
        <!-- Mobil eingeloggt: kein Avatar/Burger, Navigation über die schwebende Leiste -->
        <div :class="loggedIn ? 'hidden lg:flex items-center' : 'flex items-center'">
          <UserMenu />
        </div>
      </AuthState>
    </template>
  </UHeader>
</template>
