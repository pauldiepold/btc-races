<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import { COLOR, FONT } from './components/styles'

const { actorName } = defineProps<{
  actorName?: string
  threadTitle?: string
  bodyHtml?: string
  threadLink?: string
}>()

const intro = `Ankündigung von ${actorName}`

const body = { color: COLOR.text, fontFamily: FONT, fontSize: '16px', lineHeight: '24px', wordBreak: 'break-word' as const }
</script>

<template>
  <EmailLayout
    image="ankuendigung"
    :title="threadTitle ?? 'Ankündigung'"
    :intro="intro"
    button-text="Ankündigung öffnen"
    :button-href="threadLink"
    footnote="Ankündigungen des Vereins bekommen alle Mitglieder."
  >
    <!-- eslint-disable vue/no-v-html -- sanitisierter renderMarkdown-Output -->
    <div
      class="markdown"
      :style="body"
      v-html="bodyHtml"
    />
    <!-- eslint-enable vue/no-v-html -->
  </EmailLayout>
</template>
