<script setup lang="ts">
import { isCompleteEmail, loginButton, loginFieldMessage, type BotCheck } from '~~/shared/utils/auth/login-form'

/**
 * Login per E-Mail: ein Feld, der Button kommt erst mit einer vollständigen Adresse. Er steht dort,
 * wo vorher der Hinweis stand, damit darunter nichts springt.
 */
const props = defineProps<{
  /** Seite nach dem Login, sonst die Startseite. Muss durch `safeRedirectPath` gegangen sein. */
  redirect?: string
}>()

const { isIosPwa, createClaimId } = useLoginClaim()
const sentLinkEmail = useSentLinkEmail()

const id = useId()
const email = ref('')
const checked = ref(false)
const serverError = ref<string | null>(null)
/** Abgeschickt, auch wenn der Link noch auf die Prüfung wartet. */
const submitted = ref(false)

const complete = computed(() => isCompleteEmail(email.value))
const message = computed(() => loginFieldMessage({ email: email.value, checked: checked.value, serverError: serverError.value }))

// Cloudflare erst laden, wenn sich jemand einloggen will: Das Feld steht auf der Startseite.
const turnstileNeeded = ref(false)
const turnstile = useTemplateRef<{ reset: () => void }>('turnstile')
const turnstileToken = ref('')
const botCheck = ref<BotCheck>('pending')
const button = computed(() => loginButton({ botCheck: botCheck.value, submitted: submitted.value }))

const turnstileOptions = {
  'appearance': 'interaction-only' as const,
  'error-callback': () => {
    botCheck.value = 'error'
    submitted.value = false
  },
  'expired-callback': () => { botCheck.value = 'pending' },
  'before-interactive-callback': () => { botCheck.value = 'challenge' },
  'after-interactive-callback': () => { botCheck.value = 'pending' },
}

watch(email, () => {
  turnstileNeeded.value = true
  checked.value = false
  serverError.value = null
})

watch(turnstileToken, (token) => {
  if (!token) return
  botCheck.value = 'ready'
  if (submitted.value) send()
})

function onSubmit() {
  if (submitted.value || button.value.disabled) return
  checked.value = true
  serverError.value = null
  if (!complete.value) return
  submitted.value = true
  if (botCheck.value === 'ready') send()
}

async function send() {
  const address = email.value.trim()
  try {
    const claimId = isIosPwa() ? createClaimId() : undefined
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: {
        email: address,
        turnstileToken: turnstileToken.value,
        ...(props.redirect ? { redirect: props.redirect } : {}),
        ...(claimId ? { claimId } : {}),
      },
    })

    sentLinkEmail.value = address
    // Mit Ziel: Von dort geht es nach dem Login weiter oder zurück zum Login. Die Adresse gehört nicht in die URL.
    await navigateTo({ path: '/link-gesendet', query: { claim: claimId, redirect: props.redirect } })
  }
  catch (e: unknown) {
    turnstile.value?.reset()
    turnstileToken.value = ''
    botCheck.value = 'pending'
    serverError.value = (e as { data?: { message?: string } })?.data?.message
      ?? (e instanceof Error ? e.message : 'Ein unbekannter Fehler ist aufgetreten.')
  }
  finally {
    submitted.value = false
  }
}

const field = useTemplateRef('field')
const focused = ref(false)

/** Ohne eigenes Scrollen: Wohin die Seite rückt, bestimmt der Aufrufer. */
defineExpose({ focus: () => field.value?.inputRef?.focus({ preventScroll: true }) })

function onFocus() {
  focused.value = true
  turnstileNeeded.value = true
}

function onBlur() {
  focused.value = false
  checked.value = true
}

// Android lässt den Fokus im Feld, wenn man nur die Tastatur schließt. Die Login-Leiste bliebe weg.
const areaAboveKeyboard = useAreaAboveKeyboard(focused)
watch(areaAboveKeyboard, (area, before) => before && !area && field.value?.inputRef?.blur())
</script>

<template>
  <!-- Mindesthöhe: Feld und Button mit Abstand, auch solange dort nur der Hinweis steht. -->
  <form
    novalidate
    class="flex min-h-[106px] flex-col gap-2.5"
    @submit.prevent="onSubmit"
  >
    <label
      :for="id"
      class="sr-only"
    >E-Mail-Adresse, die beim BTC hinterlegt ist</label>
    <!-- Ab 16 px Schrift zoomt iOS beim Fokus nicht hinein. -->
    <UInput
      :id="id"
      ref="field"
      v-model="email"
      type="email"
      name="email"
      autocomplete="email"
      enterkeyhint="send"
      placeholder="Mit E-Mail einloggen"
      :readonly="submitted"
      :color="message?.error ? 'error' : undefined"
      :highlight="message?.error"
      aria-required="true"
      :aria-invalid="message?.error || undefined"
      :aria-describedby="`${id}-message`"
      class="w-full"
      :ui="{ base: ['h-12 px-3 text-center text-base md:text-base placeholder:text-muted', message?.error ? '' : 'ring-(--field-border)'] }"
      @focus="onFocus"
      @blur="onBlur"
    />
    <UButton
      v-if="complete"
      type="submit"
      block
      :label="button.label"
      :loading="button.loading"
      :disabled="button.disabled"
      class="h-12 py-0 text-base font-bold"
      :ui="{ label: 'whitespace-normal text-center leading-tight' }"
    />
    <!-- Immer im Dokument, sonst lesen Screenreader eine neue Meldung nicht vor. -->
    <p
      :id="`${id}-message`"
      aria-live="polite"
      class="text-center text-sm text-pretty empty:hidden"
      :class="message?.error ? 'font-semibold text-(--status-negative)' : 'text-muted'"
    >
      {{ message?.text }}
    </p>
    <NuxtTurnstile
      v-if="turnstileNeeded"
      ref="turnstile"
      v-model="turnstileToken"
      :options="turnstileOptions"
      class="empty:hidden"
    />
  </form>
</template>
