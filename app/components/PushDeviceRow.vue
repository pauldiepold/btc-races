<script setup lang="ts">
/**
 * „Push auf diesem Gerät“: sagt in jedem Zustand, was los ist, und bietet den nächsten
 * Schritt an. Gleicht das Gerät beim Öffnen mit dem Server ab.
 */
const TITLE = 'Push auf diesem Gerät'
const DESCRIPTIONS = {
  install: 'Geht auf dem iPhone nur in der installierten App',
  unsupported: 'Dieser Browser unterstützt kein Push',
  blocked: 'In den Einstellungen des Geräts blockiert',
  busy: 'Einen Moment …',
  disconnected: 'Verbindung zum Server fehlt',
  on: 'An',
  off: 'Aus',
}
const rowClass = 'min-h-19 gap-3.5 border-b border-accented px-4 py-3'

const push = usePushNotifications()
/** Beim Umschalten bleibt der Schalter gesperrt in der alten Stellung. */
const { state, isPushOn: enabled } = push
const toast = useToast()
const row = useTemplateRef('row')
const modalOpen = ref(false)

onMounted(() => push.init({ reconcile: true }))

async function toggle(on: boolean) {
  if (on) {
    if (await push.subscribe() === 'failed') showError('Push konnte nicht aktiviert werden')
  }
  // Wer Push bewusst ausschaltet, will auf der Startseite nicht wieder gefragt werden.
  else if (!await push.unsubscribe({ dismissNotice: true })) showError('Push konnte nicht ausgeschaltet werden')
  await keepFocus()
}

async function connect() {
  await push.reconcileWithServer()
  // „Aus“ steht auch da, wenn der Service Worker nicht antwortet.
  if (state.value === 'disconnected' || state.value === 'off') showError('Push konnte nicht verbunden werden')
  await keepFocus()
}

function showError(title: string) {
  toast.add({ title, description: 'Versuche es noch einmal.', color: 'error' })
}

/** Der gesperrte oder ersetzte Schalter verliert den Fokus, sein Nachfolger bekommt ihn. */
async function keepFocus() {
  await nextTick()
  if (document.activeElement === document.body) row.value?.querySelector('button')?.focus({ preventScroll: true })
}
</script>

<template>
  <div ref="row">
    <div
      v-if="state === 'unknown'"
      role="status"
      aria-label="Push auf diesem Gerät wird geladen"
      class="flex items-center"
      :class="rowClass"
    >
      <USkeleton class="size-[22px] shrink-0 rounded-sm" />
      <div class="flex-1">
        <USkeleton class="h-3.5 w-42 rounded-sm" />
        <USkeleton class="mt-2.5 h-[11px] w-10 rounded-sm" />
      </div>
      <USkeleton class="h-7 w-12 shrink-0 rounded-full" />
    </div>

    <AppSwitchRow
      v-else-if="state === 'on' || state === 'off' || state === 'busy'"
      :model-value="enabled"
      :label="TITLE"
      :description="DESCRIPTIONS[state]"
      :icon="enabled ? 'i-ph-bell-ringing' : 'i-ph-bell-slash'"
      :disabled="state === 'busy'"
      :class="rowClass"
      @update:model-value="toggle"
    />

    <AppListRow
      v-else-if="state === 'disconnected'"
      :title="TITLE"
      :class="rowClass"
    >
      <template #leading>
        <UIcon
          name="i-ph-warning"
          class="size-[22px] shrink-0 text-(--status-tentative)"
        />
      </template>
      <span class="block text-sm text-(--status-tentative)">{{ DESCRIPTIONS.disconnected }}</span>
      <template #trailing>
        <UButton
          label="Verbinden"
          color="neutral"
          variant="outline"
          class="h-11 shrink-0 bg-transparent px-3 text-[15px] font-bold"
          @click="connect"
        />
      </template>
    </AppListRow>

    <AppListRow
      v-else
      icon="i-ph-bell-slash"
      :title="TITLE"
      :description="DESCRIPTIONS[state]"
      :class="rowClass"
    >
      <template
        v-if="state !== 'unsupported'"
        #trailing
      >
        <UButton
          label="So geht’s"
          color="neutral"
          variant="outline"
          aria-haspopup="dialog"
          class="h-11 shrink-0 bg-transparent px-3 text-[15px] font-bold"
          @click="modalOpen = true"
        />
      </template>
    </AppListRow>

    <PushModal v-model:open="modalOpen" />
  </div>
</template>
