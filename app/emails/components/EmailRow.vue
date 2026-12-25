<script setup lang="ts">
import { COLOR, FONT } from './styles'

/** Zeile unter dem Event: Beschriftung links, Wert rechts, darüber eine Linie. */
defineProps<{ label: string }>()

const cell = {
  padding: '14px 0',
  borderTop: `1px solid ${COLOR.line}`,
  fontFamily: FONT,
  fontSize: '15px',
  lineHeight: '22px',
  verticalAlign: 'top' as const,
  wordBreak: 'break-word' as const,
}
const styles = {
  label: { ...cell, width: '108px', color: COLOR.muted },
  value: { ...cell, color: COLOR.text, fontWeight: '600' as const },
}
</script>

<template>
  <table
    role="presentation"
    width="100%"
    cellpadding="0"
    cellspacing="0"
    border="0"
    style="table-layout: fixed"
  >
    <tbody>
      <tr>
        <td :style="styles.label">
          {{ label }}
        </td>
        <td :style="styles.value">
          <slot />
        </td>
      </tr>
    </tbody>
  </table>
</template>
