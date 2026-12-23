<script setup lang="ts">
// Footer-Link „App installieren" entfällt, wenn die App bereits installiert ist.
const { isInstalledPwa, init: initPush } = usePushNotifications()
onMounted(() => initPush())
</script>

<template>
  <UFooter class="mb-4 border-t border-yellow-500/30">
    <template #left>
      <div class="flex items-center gap-2">
        <UButton
          v-if="!isInstalledPwa"
          to="/installieren"
          icon="i-ph-device-mobile-bold"
          label="App installieren"
          color="neutral"
          variant="ghost"
          size="sm"
        />
      </div>
    </template>

    <template #default>
      <div class="flex flex-col items-center gap-2">
        <UIcon
          name="i-btc-logo"
          class="size-12 text-yellow-500"
        />
        <ULink
          :href="SITE_LINKS.website"
          target="_blank"
          rel="noopener noreferrer"
          class="text-sm text-muted hover:text-primary transition-colors"
        >
          Berlin Track Club
        </ULink>
        <p class="text-sm text-muted">
          © {{ new Date().getFullYear() }} · Paul Diepold
        </p>
      </div>
    </template>

    <template #right>
      <div class="flex items-center gap-1">
        <UButton
          :to="SITE_LINKS.instagram"
          target="_blank"
          icon="i-simple-icons-instagram"
          aria-label="Instagram"
          color="neutral"
          variant="ghost"
        />
        <UButton
          :to="SITE_LINKS.github"
          target="_blank"
          icon="i-simple-icons-github"
          aria-label="GitHub"
          color="neutral"
          variant="ghost"
        />
      </div>
    </template>
  </UFooter>
</template>
