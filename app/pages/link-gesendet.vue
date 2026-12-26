<script setup lang="ts">
import { refusedLoginPath, safeRedirectPath } from '~~/shared/utils/auth/login-redirect'

definePageMeta({ title: 'Link gesendet', layout: 'subpage', mobileNav: false })

useSeoMeta({ title: 'Link gesendet | Berlin Track Club' })

const { loggedIn, fetch: refreshSession } = useUserSession()
const { pollClaim } = useLoginClaim()
const route = useRoute()
const loginTo = useLoginLink()
const back = useBackLink(() => ({ to: loginTo.value, label: 'Events' }))

const sentLinkEmail = useSentLinkEmail()
const text = computed(() => sentLinkEmail.value
  ? `Der Link ging an ${sentLinkEmail.value} und gilt 15 Minuten. Nichts da? Sieh auch im Spam nach.`
  : 'Der Link ist unterwegs und gilt 15 Minuten.')

const claimId = typeof route.query.claim === 'string' ? route.query.claim : null
const isPolling = ref(!!claimId)
let stopPolling: (() => void) | null = null

// Weiter geht es immer mit Ersetzen: Mit Zurück käme man sonst hierher und gleich wieder vor.
async function handleLoggedIn() {
  stopPolling?.()
  stopPolling = null
  await navigateTo(safeRedirectPath(route.query.redirect) ?? '/', { replace: true })
}

// Falls die Session direkt gesetzt wird (z. B. weil iOS den Magic-Link doch
// in die PWA geroutet hat und Safari-Cookies geteilt werden), sofort weiter.
watch(loggedIn, (isLoggedIn) => {
  if (isLoggedIn) handleLoggedIn()
}, { immediate: true })

onMounted(() => {
  if (!claimId) return
  stopPolling = pollClaim(claimId, async (res) => {
    if (res.status === 'ready') {
      isPolling.value = false
      await refreshSession()
      await navigateTo(safeRedirectPath(res.redirect) ?? '/', { replace: true })
    }
    else if (res.status === 'expired') {
      isPolling.value = false
      stopPolling?.()
      stopPolling = null
      // Ersetzt diese Seite: Mit Zurück käme man sonst wieder zum abgelaufenen Link.
      await navigateTo(refusedLoginPath({ reason: 'expired', redirect: route.query.redirect }), { replace: true })
    }
  })
})

onBeforeUnmount(() => {
  stopPolling?.()
  stopPolling = null
  sentLinkEmail.value = null
})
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
      icon="i-ph-paper-plane-tilt-bold"
      title="Schau in dein Postfach"
      :text="text"
    >
      <p
        v-if="isPolling"
        class="mb-2 flex items-center justify-center gap-2 text-sm font-semibold text-(--accent-text)"
      >
        <UIcon
          name="i-ph-circle-notch"
          class="size-4.5 shrink-0 animate-spin"
        />
        Die App wartet auf deinen Tipp in der Mail
      </p>
      <UButton
        :to="loginTo"
        label="Andere Adresse verwenden"
        color="neutral"
        variant="outline"
        block
        class="h-12 bg-transparent text-base font-bold"
      />
    </AppHeroPage>
  </div>
</template>
