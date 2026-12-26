<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import { COLOR, FONT } from './components/styles'

defineProps<{
  /** „Ankündigung von Lena C.“ */
  byline: string
  threadTitle: string
  bodyHtml: string
  threadLink: string
}>()

const body = { color: COLOR.text, fontFamily: FONT, fontSize: '16px', lineHeight: '24px', wordBreak: 'break-word' as const }
</script>

<template>
  <EmailLayout
    image="ankuendigung"
    :title="threadTitle"
    :intro="byline"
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
