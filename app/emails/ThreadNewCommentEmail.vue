<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import { COLOR, FONT } from './components/styles'

const { actorName, memberFirstName, threadTitle, isReply } = defineProps<{
  actorName?: string
  memberFirstName?: string
  threadTitle?: string
  commentBodyHtml?: string
  threadLink?: string
  isReply?: boolean
}>()

const title = isReply ? `${memberFirstName ?? actorName} hat dir geantwortet` : 'Neuer Kommentar'
const intro = isReply
  ? `Es geht um deinen Kommentar in „${threadTitle}“.`
  : `${actorName} hat in „${threadTitle}“ geschrieben.`

const styles = {
  comment: {
    padding: '10px 14px 12px',
    borderRadius: '6px',
    backgroundColor: COLOR.page,
    color: COLOR.text,
    fontFamily: FONT,
    fontSize: '16px',
    lineHeight: '24px',
    wordBreak: 'break-word' as const,
  },
  author: { fontSize: '14px', lineHeight: '20px', fontWeight: '700' as const },
}
</script>

<template>
  <EmailLayout
    image="kommentar"
    :title="title"
    :intro="intro"
    :button-text="isReply ? 'Antwort ansehen' : 'Kommentar ansehen'"
    :button-href="threadLink"
  >
    <div :style="styles.comment">
      <div :style="styles.author">
        {{ actorName }}
      </div>
      <!-- eslint-disable vue/no-v-html -- sanitisierter renderMarkdown-Output -->
      <div
        class="markdown"
        v-html="commentBodyHtml"
      />
      <!-- eslint-enable vue/no-v-html -->
    </div>
  </EmailLayout>
</template>
