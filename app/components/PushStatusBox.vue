<script setup lang="ts">
/** Push-Zustand des Geräts auf der Seite „Benachrichtigungen“. Gleicht ihn beim Öffnen mit dem Server ab. */
const toast = useToast()
const push = usePushNotifications()
const modalOpen = ref(false)

onMounted(() => push.init({ reconcile: true }))

const pushSyncPending = computed(() => push.serverSyncStatus.value === 'pending')

const showPushServerDrift = computed(
  () =>
    push.serverSyncStatus.value === 'failed'
    && push.isSubscribed.value
    && push.isGranted.value
    && !push.needsInstallFirst.value,
)

const pushAvailable = push.isPushChannelAvailable

async function retryPushReconcile() {
  await push.reconcileWithServer()
  if (push.serverSyncStatus.value === 'synced') {
    toast.add({ title: 'Push-Verbindung wiederhergestellt', color: 'success' })
  }
  else if (push.serverSyncStatus.value === 'failed') {
    toast.add({
      title: 'Verbindung fehlgeschlagen',
      description: 'Bitte versuche es erneut.',
      color: 'error',
    })
  }
}
</script>

<template>
  <div>
    <div
      v-if="pushSyncPending"
      class="rounded-sm border border-default bg-muted/50 p-4 flex items-start gap-3"
    >
      <UIcon
        name="i-ph-arrows-clockwise"
        class="size-5 text-muted shrink-0 mt-0.5 animate-spin"
      />
      <div class="flex-1 min-w-0">
        <p class="text-sm font-medium text-highlighted">
          Stelle die Push-Verbindung mit dem Server her …
        </p>
        <p class="text-xs text-muted mt-0.5">
          Einen Moment, die Einstellungen werden abgeglichen.
        </p>
      </div>
    </div>

    <div
      v-else-if="showPushServerDrift"
      class="rounded-sm border border-amber-500/40 bg-amber-500/10 p-4 flex items-start gap-3"
    >
      <UIcon
        name="i-ph-warning"
        class="size-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
      />
      <div class="flex-1 min-w-0">
        <p class="text-sm font-medium text-highlighted">
          Push auf dem Gerät erkannt, Server nicht erreicht
        </p>
        <p class="text-xs text-muted mt-0.5">
          Dein Browser ist bereit, aber die Registrierung fehlt auf dem Server (z. B. nach einem Datenbank-Reset). Verbinde die Registrierung erneut.
        </p>
      </div>
      <UButton
        label="Erneut verbinden"
        color="primary"
        variant="soft"
        size="xs"
        icon="i-ph-arrows-clockwise"
        @click="retryPushReconcile"
      />
    </div>

    <div
      v-else-if="!pushAvailable && push.needsInstallFirst.value"
      class="rounded-sm border border-default bg-muted/50 p-4 flex items-start gap-3"
    >
      <UIcon
        name="i-ph-device-mobile"
        class="size-5 text-muted shrink-0 mt-0.5"
      />
      <div class="flex-1 min-w-0">
        <p class="text-sm font-medium text-highlighted">
          Auf dem iPhone: App zuerst installieren
        </p>
        <p class="text-xs text-muted mt-0.5">
          Push-Benachrichtigungen gibt es auf iOS nur in der installierten App. Die Anleitung zeigt dir Schritt für Schritt, wie das geht.
        </p>
      </div>
      <UButton
        to="/installieren"
        label="Anleitung"
        color="primary"
        variant="soft"
        size="xs"
        icon="i-ph-arrow-right"
        trailing
        class="shrink-0"
      />
    </div>

    <div
      v-else-if="!pushAvailable"
      class="rounded-sm border border-default bg-muted/50 p-4 flex items-start gap-3"
    >
      <UIcon
        name="i-ph-bell-slash"
        class="size-5 text-muted shrink-0 mt-0.5"
      />
      <div class="flex-1 min-w-0">
        <p class="text-sm font-medium text-highlighted">
          Push-Benachrichtigungen sind nicht aktiviert
        </p>
        <p class="text-xs text-muted mt-0.5">
          Aktiviere Push, um Benachrichtigungen auch auf deinem Gerät zu erhalten.
        </p>
      </div>
      <UButton
        label="Aktivieren"
        color="primary"
        variant="soft"
        size="xs"
        icon="i-ph-bell-ringing"
        @click="modalOpen = true"
      />
    </div>

    <div
      v-else
      class="rounded-sm border border-success/30 bg-success/10 p-4 flex items-start gap-3"
    >
      <UIcon
        name="i-ph-bell-ringing"
        class="size-5 text-success shrink-0 mt-0.5"
      />
      <div class="flex-1 min-w-0">
        <p class="text-sm font-medium text-highlighted">
          Push-Benachrichtigungen sind aktiv
        </p>
        <p class="text-xs text-muted mt-0.5">
          Dieses Gerät empfängt Push-Benachrichtigungen.
        </p>
      </div>
    </div>

    <PushModal v-model:open="modalOpen" />
  </div>
</template>
