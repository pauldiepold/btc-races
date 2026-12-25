<script setup lang="ts">
/** Vorschaubild aller Seiten ohne eigenes. */
defineProps<{ square?: boolean }>()
</script>

<template>
  <div style="position: relative; width: 100%; height: 100%; display: flex; background-color: #18181b;">
    <AppLogoTrack
      :x="square ? 400 : 600"
      :y="square ? 340 : 255"
      :scale="square ? 2.8 : 2.4"
    />
    <!-- Blendet die Bahnen hinter dem Schriftzug aus. -->
    <div
      style="
        position: absolute;
        bottom: 0;
        left: 0;
        width: 100%;
        height: 55%;
        background-image: linear-gradient(to top, #18181b 0%, #18181b 42%, rgba(24, 24, 27, 0) 100%);
      "
    />
    <div
      :style="{
        position: 'absolute',
        left: 0,
        bottom: square ? '110px' : '72px',
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        color: '#ffffff',
        fontFamily: 'Space Grotesk',
        fontWeight: 700,
        fontSize: '72px',
        lineHeight: 1.1,
        letterSpacing: '-1.5px',
      }"
    >
      Berlin Track Club
    </div>
  </div>
</template>
