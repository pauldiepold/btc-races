<script setup lang="ts">
import type { DisciplineStatusItem } from '~~/shared/utils/ladv/ladv-diff'
import EmailRow from './EmailRow.vue'
import { COLOR } from './styles'

/** Zeile mit Disziplinen untereinander, als `DisciplineStatusItem` mit dem Stand bei LADV darunter. */
const { label = 'Disziplin', items = [] } = defineProps<{
  label?: string
  items?: (string | DisciplineStatusItem)[]
}>()

const lines = items.map(item => typeof item === 'string'
  ? { text: item, status: null }
  : { text: item.label, status: item.ladvPending ? 'Noch nicht in LADV gemeldet' : 'In LADV gemeldet' })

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
