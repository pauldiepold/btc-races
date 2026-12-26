<script setup lang="ts">
import type { DisciplineItem } from '~~/shared/utils/ladv/ladv-diff'
import EmailRow from './EmailRow.vue'
import { COLOR } from './styles'

/** Zeile mit Disziplinen untereinander, darunter der Stand bei LADV, wenn er angegeben ist. */
const { label = 'Disziplin', items = [] } = defineProps<{
  label?: string
  items?: DisciplineItem[]
}>()

const lines = items.map(({ label, ladvPending }) => ({
  text: label,
  status: ladvPending === undefined ? null : ladvPending ? 'Noch nicht in LADV gemeldet' : 'In LADV gemeldet',
}))

const status = { color: COLOR.muted, fontWeight: '400' as const }
</script>

<template>
  <EmailRow
    v-if="lines.length > 0"
    :label="label"
  >
    <div
      v-for="line in lines"
      :key="line.text"
    >
      {{ line.text }}
      <div
        v-if="line.status"
        :style="status"
      >
        {{ line.status }}
      </div>
    </div>
  </EmailRow>
</template>
