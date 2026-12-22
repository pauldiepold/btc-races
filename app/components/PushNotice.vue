<script setup lang="ts">
/**
 * Hinweis auf Push als erste Zeile einer Liste, nur mobil. Am Desktop zeigt das Layout
 * den `PushBanner`. Wann die Zeile da ist, entscheidet die Seite (`usePushNotice`).
 */
defineProps<{ visible: boolean }>()

const push = usePushNotifications()
const modalOpen = ref(false)
</script>

<template>
  <div
    v-if="visible"
    class="flex items-center gap-3 border-b max-[390px]:gap-2 border-default py-2.5 pr-[max(0.25rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:hidden"
  >
    <UIcon
      name="i-ph-bell-ringing"
      class="size-[22px] shrink-0 text-muted"
    />
    <p class="min-w-0 flex-1 text-sm leading-[19px]">
      <span class="block font-semibold">Push-Benachrichtigungen</span>
      <span class="block text-muted">Meldungen und Erinnerungen</span>
    </p>
    <UButton
      label="Aktivieren"
      color="neutral"
      variant="outline"
      aria-haspopup="dialog"
      class="h-11 shrink-0 bg-transparent px-3 text-sm font-bold max-[390px]:px-2.5"
      @click="modalOpen = true"
    />
    <UButton
      icon="i-ph-x"
      color="neutral"
      variant="ghost"
      aria-label="Hinweis schließen"
      class="-ml-2 h-11 w-10 shrink-0 justify-center p-0 text-muted"
      :ui="{ leadingIcon: 'size-[18px]' }"
      @click="push.dismissBanner()"
    />
  </div>
  <!-- Außerhalb der Zeile: Nach dem Aktivieren verschwindet sie, der Dialog schließt selbst. -->
  <PushModal v-model:open="modalOpen" />
</template>
