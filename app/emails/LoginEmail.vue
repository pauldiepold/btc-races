<script setup lang="ts">
import EmailLayout from './components/EmailLayout.vue'
import { emailGreeting } from '~~/shared/utils/notification/email-texts'
import { COLOR, FONT } from './components/styles'

const { firstName } = defineProps<{
  firstName?: string
  magicLink: string
  expiryMinutes: number
}>()

const intro = `${emailGreeting(firstName)} damit loggst du dich in der App ein.`

const styles = {
  text: { color: COLOR.muted, fontFamily: FONT, fontSize: '14px', lineHeight: '21px', textAlign: 'center' as const },
  link: { color: COLOR.text, wordBreak: 'break-all' as const },
}
</script>

<template>
  <EmailLayout
    image="login"
    title="Dein Login-Link"
    :intro="intro"
    button-text="Jetzt einloggen"
    :button-href="magicLink"
    :button-note="`${expiryMinutes} Minuten gültig, nur einmal nutzbar`"
    footnote="Du hast keinen Link angefordert? Dann ignoriere diese E-Mail."
  >
    <div :style="styles.text">
      Button geht nicht? Kopiere diesen Link in den Browser:<br>
      <a
        :href="magicLink"
        :style="styles.link"
      >{{ magicLink }}</a>
    </div>
  </EmailLayout>
</template>
