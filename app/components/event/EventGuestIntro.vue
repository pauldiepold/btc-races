<script setup lang="ts">
/** Unter der Eventliste für Gäste: wessen Wettkämpfe das sind. Bewusst keine Anleitung, Mitglieder brauchen keine. */
const LINK = 'font-semibold text-default underline decoration-(--ui-border-accented) underline-offset-3'
</script>

<template>
  <p class="pt-7 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-[15px] leading-[23px] text-pretty text-muted lg:px-4">
    Diese Wettkämpfe stehen bei uns als Nächstes an. Mehr über uns auf
    <ULink
      raw
      :href="SITE_LINKS.website"
      target="_blank"
      rel="noopener noreferrer"
      :class="LINK"
    >berlin-track-club.de</ULink>
    und bei
    <ULink
      raw
      :href="SITE_LINKS.instagram"
      target="_blank"
      rel="noopener noreferrer"
      :class="LINK"
    >Instagram</ULink>.
  </p>
</template>
