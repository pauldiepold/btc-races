<script setup lang="ts">
/** Vorschaubild eines Events. Die Texte kommen fertig aus `eventPreviewImage`. */
const props = defineProps<{
  label?: string
  cancelled?: boolean
  // Die Werte reisen in der Adresse des Bilds. Ein Name nur aus Ziffern kommt als Zahl an.
  name?: string | number
  day?: string
  place?: string | number
  square?: boolean
}>()

const nameSize = computed(() => {
  const { length } = String(props.name ?? '')
  return length <= 24 ? 76 : length <= 45 ? 64 : length <= 60 ? 54 : 48
})
</script>

<template>
  <div style="position: relative; width: 100%; height: 100%; display: flex; background-color: #18181b;">
    <AppLogoTrack
      :x="square ? 400 : 980"
      :y="square ? 205 : 255"
      :scale="square ? 2 : 2.5"
    />
    <!-- Blendet die Bahnen hinter dem Text aus. -->
    <div
      :style="square
        ? {
          position: 'absolute',
          left: 0,
          bottom: 0,
          width: '100%',
          height: '65%',
          backgroundImage: 'linear-gradient(to top, #18181b 0%, rgba(24, 24, 27, 0.9) 60%, rgba(24, 24, 27, 0) 100%)',
        }
        : {
          position: 'absolute',
          left: 0,
          top: 0,
          width: '800px',
          height: '100%',
          backgroundImage: 'linear-gradient(to right, #18181b 0%, rgba(24, 24, 27, 0.85) 75%, rgba(24, 24, 27, 0) 100%)',
        }"
    />
    <div
      :style="{
        position: 'absolute',
        left: square ? '56px' : '72px',
        bottom: square ? '52px' : '60px',
        width: square ? '688px' : '690px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        color: '#d4d4d8',
        fontFamily: 'Raleway',
        fontFeatureSettings: '\'lnum\'',
        fontSize: '34px',
        lineHeight: 1.25,
      }"
    >
      <div :style="{ color: cancelled ? '#f87171' : '#ffb700', fontWeight: 700 }">
        {{ label }}
      </div>
      <div
        :style="{
          color: '#ffffff',
          fontFamily: 'Space Grotesk',
          fontWeight: 700,
          fontSize: `${nameSize}px`,
          lineHeight: 1.1,
          letterSpacing: '-1px',
          overflowWrap: 'anywhere',
          textOverflow: 'ellipsis',
          lineClamp: 3,
        }"
      >
        {{ name }}
      </div>
      <div
        v-if="day"
        style="font-weight: 600;"
      >
        {{ day }}
      </div>
      <div
        v-if="place"
        style="font-weight: 500; overflow-wrap: anywhere; text-overflow: ellipsis; line-clamp: 2;"
      >
        {{ place }}
      </div>
    </div>
  </div>
</template>
