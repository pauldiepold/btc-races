<script setup lang="ts">
definePageMeta({ title: 'Du bist drin', layout: 'subpage', mobileNav: false })

useSeoMeta({ title: 'Du bist drin | Berlin Track Club' })
</script>

<template>
  <div class="pt-(--app-top-bar-height)">
    <AppHeroPage
      icon="i-ph-check-bold"
      title="Du bist drin"
      text="Du kannst dieses Fenster schließen. In der App bist du gleich eingeloggt."
    >
      <UButton
        to="/"
        label="Hier im Browser weiter"
        color="neutral"
        variant="outline"
        block
        class="h-12 bg-transparent text-base font-bold"
      />
    </AppHeroPage>
  </div>
</template>
