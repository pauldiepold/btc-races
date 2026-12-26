<script setup lang="ts">
import { readRefusedLogin, safeRedirectPath } from '~~/shared/utils/auth/login-redirect'

definePageMeta({ title: 'Zeit abgelaufen', layout: 'subpage', mobileNav: false })

const { loggedIn } = useUserSession()
const route = useRoute()
const loginTo = useLoginLink()
const refused = computed(() => readRefusedLogin(route.query))

const title = computed(() => refused.value.reason === 'inactive' ? 'Deine Mitgliedschaft ist nicht aktiv' : 'Zeit abgelaufen')
useSeoMeta({ title: () => `${title.value} | Berlin Track Club` })

// Benutzten Link noch einmal geöffnet und schon eingeloggt: gleich weiter. Nicht, wenn die App
// den Link angefordert hat, denn dort fehlt der Login noch.
watch(loggedIn, (isLoggedIn) => {
  if (isLoggedIn && refused.value.reason === 'expired' && !refused.value.fromApp) {
    navigateTo(safeRedirectPath(route.query.redirect) ?? '/', { replace: true })
  }
}, { immediate: true })

const BUTTON = 'h-12 text-base font-bold'
</script>

<template>
  <div class="pt-(--app-top-bar-height)">
    <AppHeroPage
      v-if="refused.reason === 'inactive'"
      icon="i-ph-user-circle-minus-bold"
      :title="title"
      text="Wende dich bitte an den BTC."
    >
      <UButton
        to="/"
        label="Zu den Events"
        block
        :class="BUTTON"
      />
    </AppHeroPage>
    <template v-else>
      <!-- Öffnet iOS den Link doch in der App, gilt dort die zweite Fassung. Das kennt nur das CSS schon beim ersten Bild. -->
      <AppHeroPage
        v-if="refused.fromApp"
        icon="i-ph-timer-bold"
        :title="title"
        text="Geh zurück in die App und fordere dort einen neuen Link an."
        class="[@media(display-mode:standalone)]:hidden"
      >
        <UButton
          :to="loginTo"
          label="Hier im Browser einloggen"
          color="neutral"
          variant="outline"
          block
          :class="[BUTTON, 'bg-transparent']"
        />
      </AppHeroPage>
      <AppHeroPage
        icon="i-ph-timer-bold"
        :title="title"
        text="Der Link gilt 15 Minuten und nur einmal. Hol dir einfach einen neuen."
        :class="{ 'not-[@media(display-mode:standalone)]:hidden': refused.fromApp }"
      >
        <UButton
          :to="loginTo"
          label="Neuen Link anfordern"
          block
          :class="BUTTON"
        />
      </AppHeroPage>
    </template>
  </div>
</template>
