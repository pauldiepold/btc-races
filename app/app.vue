<script setup lang="ts">
import { de } from '@nuxt/ui/locale'

const route = useRoute()
const currentTab = computed(() => activeNavTab(route.path))
const desktopNavItems = computed(() =>
  NAV_ITEMS.filter(i => i.tab !== 'profil').map(i => ({
    label: i.label,
    to: i.to,
    icon: i.icon,
    active: currentTab.value === i.tab,
  })),
)

// Footer-Link „App installieren" entfällt, wenn die App bereits installiert ist.
const { isInstalledPwa, init: initPush } = usePushNotifications()
onMounted(() => initPush())

useSeoMeta({
  description: 'Wettkampf & Trainingsverwaltung des Berlin Track Clubs',
  ogTitle: 'Berlin Track Club',
  ogDescription: 'Wettkampf & Trainingsverwaltung des Berlin Track Clubs',
  twitterTitle: 'Berlin Track Club',
  twitterDescription: 'Wettkampf & Trainingsverwaltung des Berlin Track Clubs',
  twitterCard: 'summary_large_image',
})

useHead({
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' },
    { name: 'theme-color', content: '#ffb700' },
    { name: 'mobile-web-app-capable', content: 'yes' },
    { name: 'apple-mobile-web-app-capable', content: 'yes' },
    { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
    { name: 'apple-mobile-web-app-title', content: 'Berlin Track Club' },
  ],
  htmlAttrs: {
    lang: 'de',
  },
})
</script>

<template>
  <UApp
    :locale="de"
    :toaster="{
      position: 'top-center',
      duration: 3000,
    }"
  >
    <UHeader
      title="Berlin Track Club"
      :toggle="false"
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

    <NuxtLoadingIndicator
      color="#ffb700"
      :height="2"
    />

    <PushBanner />

    <UMain>
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </UMain>

    <UFooter class="mb-4 border-t border-yellow-500/30">
      <template #left>
        <div class="flex items-center gap-2">
          <UButton
            v-if="!isInstalledPwa"
            to="/installieren"
            icon="i-ph-device-mobile-bold"
            label="App installieren"
            color="neutral"
            variant="ghost"
            size="sm"
          />
        </div>
      </template>

      <template #default>
        <div class="flex flex-col items-center gap-2">
          <UIcon
            name="i-btc-logo"
            class="size-12 text-yellow-500"
          />
          <ULink
            href="https://berlin-track-club.de"
            target="_blank"
            rel="noopener noreferrer"
            class="text-sm text-muted hover:text-primary transition-colors"
          >
            Berlin Track Club
          </ULink>
          <p class="text-sm text-muted">
            © {{ new Date().getFullYear() }} · Paul Diepold
          </p>
        </div>
      </template>

      <template #right>
        <div class="flex items-center gap-1">
          <UButton
            to="https://www.instagram.com/berlintrackclub/"
            target="_blank"
            icon="i-simple-icons-instagram"
            aria-label="Instagram"
            color="neutral"
            variant="ghost"
          />
          <UButton
            to="https://github.com/pauldiepold/btc-races"
            target="_blank"
            icon="i-simple-icons-github"
            aria-label="GitHub"
            color="neutral"
            variant="ghost"
          />
        </div>
      </template>
    </UFooter>

    <AuthState v-slot="{ loggedIn }">
      <template v-if="loggedIn">
        <!-- Platz für die schwebende Leiste (Höhe + Abstand + Safe-Area), nur mobil -->
        <div
          class="lg:hidden"
          aria-hidden="true"
          style="height: calc(var(--mobile-nav-height) + var(--mobile-nav-gap) + env(safe-area-inset-bottom))"
        />
        <MobileNavBar />
      </template>
    </AuthState>
  </UApp>
</template>
