<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import * as z from 'zod'
import { safeRedirectPath } from '~~/shared/utils/login-redirect'

definePageMeta({ title: 'Login', layout: 'subpage', mobileNav: false })

useSeoMeta({ title: 'Einloggen | Berlin Track Club' })

const { loggedIn } = useUserSession()
const { isIosPwa, createClaimId } = useLoginClaim()
const sentLinkEmail = useSentLinkEmail()
const route = useRoute()
const back = useBackLink({ to: '/', label: 'Events' })
const loading = ref(false)
const turnstileToken = ref('')
const turnstile = ref()
const turnstileState = ref<'pending' | 'challenge' | 'ready' | 'error'>('pending')

/** Seite, von der man kam, samt Filtern. */
const redirect = computed(() => safeRedirectPath(route.query.redirect))

// Bereits eingeloggt: gleich weiter
watch(loggedIn, (isLoggedIn) => {
  if (isLoggedIn) {
    navigateTo(redirect.value ?? '/')
  }
}, { immediate: true })

watch(turnstileToken, (token) => {
  if (token) turnstileState.value = 'ready'
})

const turnstileOptions = {
  'appearance': 'interaction-only' as const,
  'error-callback': () => { turnstileState.value = 'error' },
  'expired-callback': () => { turnstileState.value = 'pending' },
  'before-interactive-callback': () => { turnstileState.value = 'challenge' },
  'after-interactive-callback': () => { turnstileState.value = 'pending' },
}

const schema = z.object({
  email: z.email('Bitte gib eine gültige E-Mail-Adresse ein'),
})

type Schema = z.output<typeof schema>

const state = reactive({ email: '' })

/** Meldung vom Server, steht am Feld bis zur nächsten Eingabe. */
const formError = ref<string | null>(null)
watch(() => state.email, () => {
  formError.value = null
})

const loadingMessages = [
  'Link wird generiert...',
  'E-Mail wird gesendet...',
  'Gleich da...',
]
const loadingMessageIndex = ref(0)
let messageInterval: ReturnType<typeof setInterval> | null = null

watch(loading, (isLoading) => {
  if (isLoading) {
    loadingMessageIndex.value = 0
    messageInterval = setInterval(() => {
      if (loadingMessageIndex.value < loadingMessages.length - 1) {
        loadingMessageIndex.value++
      }
    }, 900)
  }
  else {
    stopMessages()
  }
})

function stopMessages() {
  if (messageInterval) clearInterval(messageInterval)
  messageInterval = null
}

// Nach dem Absenden bleibt `loading`, bis die nächste Seite da ist. Der Watcher läuft dann nicht mehr.
onBeforeUnmount(stopMessages)

const submitLabel = computed(() => {
  if (loading.value) return 'Link anfordern'
  switch (turnstileState.value) {
    case 'pending': return 'Bots werden disqualifiziert…'
    case 'challenge': return '👇 Bestätige unten, dass du Mensch bist'
    case 'error': return 'Bot-Check fehlgeschlagen. Neu laden.'
    case 'ready': return 'Link anfordern'
  }
  return 'Link anfordern'
})

const submitDisabled = computed(() => turnstileState.value === 'challenge' || turnstileState.value === 'error')
const submitLoading = computed(() => loading.value || turnstileState.value === 'pending')

const progress = computed(() => {
  if (loading.value) return loadingMessages[loadingMessageIndex.value]
  return turnstileState.value === 'pending' ? '🛡️ Cloudflare prüft kurz' : ''
})

async function onSubmit(payload: FormSubmitEvent<Schema>) {
  formError.value = null

  if (turnstileState.value !== 'ready' || !turnstileToken.value) {
    formError.value = 'Die Sicherheitsprüfung ist noch nicht abgeschlossen. Bitte warte einen Moment.'
    return
  }

  loading.value = true
  try {
    const claimId = isIosPwa() ? createClaimId() : undefined

    await $fetch('/api/auth/login', {
      method: 'POST',
      body: {
        email: payload.data.email,
        turnstileToken: turnstileToken.value,
        ...(redirect.value ? { redirect: redirect.value } : {}),
        ...(claimId ? { claimId } : {}),
      },
    })

    sentLinkEmail.value = payload.data.email
    // Mit Ziel: Von dort geht es nach dem Login weiter oder zurück zum Login. Die Adresse gehört nicht in die URL.
    await navigateTo({ path: '/link-gesendet', query: { claim: claimId, redirect: redirect.value } })
  }
  catch (e: unknown) {
    turnstile.value?.reset()
    turnstileToken.value = ''
    turnstileState.value = 'pending'
    formError.value = (e as { data?: { message?: string } })?.data?.message
      ?? (e instanceof Error ? e.message : 'Ein unbekannter Fehler ist aufgetreten.')
  }
  finally {
    loading.value = false
  }
}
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
      <UForm
        :schema="schema"
        :state="state"
        class="flex flex-col gap-2.5"
        @submit="onSubmit"
      >
        <!-- `aria-live`: Die Meldung vom Server kommt, wenn der Fokus schon woanders ist. -->
        <UFormField
          name="email"
          label="E-Mail-Adresse, wie beim BTC hinterlegt"
          :error="formError ?? undefined"
          aria-live="polite"
          :ui="{ label: 'font-semibold', container: 'mt-2.5', error: 'font-semibold text-(--status-negative)' }"
        >
          <!-- Ab 16 px Schrift zoomt iOS beim Fokus nicht hinein. -->
          <UInput
            v-model="state.email"
            type="email"
            autocomplete="email"
            enterkeyhint="send"
            aria-required="true"
            class="w-full"
            :ui="{ base: 'h-12 px-3 text-base md:text-base ring-(--field-border)' }"
          />
        </UFormField>
        <UButton
          type="submit"
          block
          :label="submitLabel"
          :loading="submitLoading"
          :disabled="submitDisabled"
          class="h-12 py-0 text-base font-bold"
          :ui="{ label: 'whitespace-normal text-center leading-tight' }"
        />
        <!-- Feste Höhe, damit beim Wechsel der Texte nichts springt. -->
        <p class="min-h-5 text-center text-sm text-muted">
          {{ progress }}
        </p>
        <NuxtTurnstile
          ref="turnstile"
          v-model="turnstileToken"
          :options="turnstileOptions"
        />
      </UForm>
    </AppHeroPage>
  </div>
</template>
