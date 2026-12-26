<script setup lang="ts">
import type { LadvPerson } from '~~/shared/utils/ladv/ladv-todos'
import { COLOR, FONT } from './styles'

/** Personen untereinander, darüber eine Linie. */
defineProps<{ people: LadvPerson[] }>()

const text = { fontFamily: FONT, fontSize: '15px', lineHeight: '22px' }
const styles = {
  section: { padding: '8px 0', borderTop: `1px solid ${COLOR.line}` },
  person: { padding: '8px 0' },
  name: { ...text, color: COLOR.text, fontWeight: '600' as const },
  line: { ...text, color: COLOR.muted },
}
</script>

<template>
  <div :style="styles.section">
    <div
      v-for="(person, index) in people"
      :key="index"
      :style="styles.person"
    >
      <div :style="styles.name">
        {{ person.name }}
      </div>
      <div
        v-for="line in person.lines"
        :key="line"
        :style="styles.line"
      >
        {{ line }}
      </div>
    </div>
  </div>
</template>
