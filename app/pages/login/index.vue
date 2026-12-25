<script setup lang="ts">
import { safeRedirectPath } from '~~/shared/utils/login-redirect'

definePageMeta({ title: 'Login', layout: 'subpage', mobileNav: false })

useSeoMeta({ title: 'Einloggen | Berlin Track Club' })

const { loggedIn } = useUserSession()
const route = useRoute()
const back = useBackLink({ to: '/', label: 'Events' })

/** Seite, von der man kam, samt Filtern. */
const redirect = computed(() => safeRedirectPath(route.query.redirect))

// Bereits eingeloggt: gleich weiter
watch(loggedIn, (isLoggedIn) => {
  if (isLoggedIn) {
    navigateTo(redirect.value ?? '/')
  }
}, { immediate: true })
</script>

<template>
  <div>
    <AppTopBar
      line-on-scroll
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />
    <AppHeroPage
      title="Einloggen"
      text="Du bekommst einen Link per E-Mail. Ein Passwort brauchst du nicht."
    >
      <LoginForm :redirect="redirect" />
    </AppHeroPage>
  </div>
</template>
