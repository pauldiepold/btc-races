<script setup lang="ts">
import { allowPushSteps, pushDialogCase } from '~~/shared/utils/notification/push-dialog'

/**
 * Erklärt, was kommt, bevor der Browser nach Push fragt. Ist Push blockiert oder fehlt auf
 * dem iPhone die installierte App, zeigt der Dialog stattdessen den nächsten Schritt.
 *
 * Nicht in etwas einhängen, das nach dem Aktivieren verschwindet: Der Dialog schließt selbst.
 */
const open = defineModel<boolean>('open', { default: false })

const push = usePushNotifications()
const toast = useToast()

const mode = computed(() => pushDialogCase({
  needsInstall: push.needsInstallFirst.value,
  denied: push.isDenied.value,
}))

const topics = [
  { icon: 'i-ph-megaphone', label: 'Ankündigungen und neuen Events' },
  { icon: 'i-ph-chat-circle', label: 'Kommentaren, wenn du beteiligt bist' },
  { icon: 'i-ph-calendar-x', label: 'Absagen und Terminänderungen' },
  { icon: 'i-ph-hourglass-medium', label: 'Meldefristen und LADV-Meldungen' },
]
const steps = computed(() => allowPushSteps(push.device.value))

const texts = computed(() => ({
  ready: {
    title: 'Push aktivieren',
    description: 'Du bekommst auf diesem Gerät eine Nachricht bei:',
  },
  install: {
    title: 'Erst die App installieren',
    description: 'Apple erlaubt Push nur für Apps auf dem Home-Bildschirm. Installiere die App, öffne sie von dort und schalte Push hier ein.',
  },
  blocked: {
    title: 'Push erlauben',
    description: 'Du hast Push für diese App abgelehnt. Nur du kannst das wieder ändern:',
  },
}[mode.value]))

const loading = ref(false)
const failed = ref(false)

watch(open, (isOpen) => {
  if (isOpen) failed.value = false
})

async function activate() {
  failed.value = false
  loading.value = true
  const result = await push.subscribe()
  loading.value = false

  if (result === 'subscribed') {
    open.value = false
    toast.add({ title: 'Push ist aktiviert', color: 'success' })
  }
  else if (result === 'failed') {
    // Mit Zurück geht der Dialog auch zu, während das Aktivieren noch läuft.
    if (open.value) failed.value = true
    else toast.add({ title: 'Push konnte nicht aktiviert werden', description: 'Versuche es noch einmal.', color: 'error' })
  }
}

async function openGuide() {
  open.value = false
  await navigateTo('/installieren')
}
</script>

<template>
  <AppSheet
    v-model:open="open"
    :title="texts.title"
    :description="texts.description"
  >
    <template
      v-if="mode !== 'install'"
      #default
    >
      <ol v-if="mode === 'blocked'">
        <li
          v-for="(step, index) in steps"
          :key="step"
          class="flex gap-3 py-[7px]"
        >
          <span
            aria-hidden="true"
            class="grid size-6 shrink-0 place-items-center rounded-full bg-accented font-display text-[13px] font-bold"
          >{{ index + 1 }}</span>
          <span class="min-w-0">{{ step }}</span>
        </li>
      </ol>
      <template v-else>
        <ul>
          <li
            v-for="topic in topics"
            :key="topic.label"
            class="flex items-center gap-3.5 py-[7px]"
          >
            <UIcon
              :name="topic.icon"
              class="size-[22px] shrink-0 text-muted"
            />
            <span class="min-w-0">{{ topic.label }}</span>
          </li>
        </ul>
        <p class="pt-3 text-sm text-muted">
          Solange du ein Gerät mit Push hast, kommen persönliche Nachrichten, etwa zur LADV-Meldung, als Push statt als E-Mail.
          Was du wie bekommst, stellst du im Profil unter „Benachrichtigungen“ ein.
        </p>
      </template>
    </template>

    <template
      v-if="mode !== 'blocked'"
      #footer
    >
      <p
        v-if="failed"
        role="alert"
        class="mb-1 text-sm font-medium text-(--status-negative)"
      >
        Push konnte nicht aktiviert werden. Versuche es noch einmal.
      </p>
      <UButton
        v-if="mode === 'install'"
        label="Anleitung öffnen"
        block
        class="h-12 text-base font-bold"
        @click="openGuide"
      />
      <UButton
        v-else
        label="Push aktivieren"
        :loading="loading"
        block
        class="h-12 text-base font-bold"
        @click="activate"
      />
    </template>
  </AppSheet>
</template>
