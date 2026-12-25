<script setup lang="ts">
import { COLOR, FONT } from './styles'

const { quiet = false } = defineProps<{
  href: string
  text: string
  /** Nur Umriss, für Absagen */
  quiet?: boolean
}>()

const style = {
  display: 'block',
  boxSizing: 'border-box' as const,
  padding: '11px 24px',
  border: `1px solid ${quiet ? '#71717a' : COLOR.yellow}`,
  borderRadius: '6px',
  backgroundColor: quiet ? COLOR.black : COLOR.yellow,
  color: quiet ? COLOR.white : COLOR.black,
  fontFamily: FONT,
  fontSize: '16px',
  lineHeight: '24px',
  fontWeight: '700' as const,
  textAlign: 'center' as const,
}
</script>

<template>
  <EButton
    :style="style"
    :href="href"
  >
    {{ text }}
  </EButton>
</template>
