<script setup lang="ts">
const { needsNotice, needsInstallFirst, init, dismissBanner } = usePushNotifications()
const route = useRoute()

// Auf der Anleitung selbst führt der Hinweis nirgendwohin, solange die App noch fehlt.
const visible = computed(() => needsNotice.value && !(needsInstallFirst.value && route.path === '/installieren'))

const modalOpen = ref(false)

onMounted(() => {
  init()
})
</script>

<template>
  <Transition
    enter-active-class="transition-all duration-200 ease-out"
    enter-from-class="opacity-0 -translate-y-2"
    leave-active-class="transition-all duration-150 ease-in"
    leave-to-class="opacity-0 -translate-y-2"
  >
    <div
      v-if="visible"
      class="border-b border-yellow-500/30 bg-yellow-500/10"
    >
      <UContainer class="flex items-center gap-3 py-2">
        <UIcon
          name="i-ph-bell-ringing-bold"
          class="size-5 text-(--accent-text) shrink-0"
        />
        <p class="text-sm text-highlighted flex-1 min-w-0">
          <span class="font-medium">Push-Benachrichtigungen aktivieren</span>
          <span class="text-muted hidden sm:inline"> — Verpasse keine LADV-Meldungen und Wettkampf-Erinnerungen.</span>
        </p>
        <UButton
          label="Aktivieren"
          color="primary"
          size="sm"
          aria-haspopup="dialog"
          @click="modalOpen = true"
        />
        <UButton
          icon="i-ph-x"
          color="neutral"
          variant="ghost"
          size="sm"
          aria-label="Banner schließen"
          @click="dismissBanner()"
        />
      </UContainer>
    </div>
  </Transition>
  <!-- Außerhalb des Banners: Nach dem Aktivieren verschwindet er, der Dialog schließt selbst. -->
  <PushModal v-model:open="modalOpen" />
</template>
