<script setup lang="ts">
import type { LadvPerson } from '~~/shared/utils/ladv/ladv-todos'
import { COLOR, FONT, FONT_DISPLAY } from './styles'

/** Abschnitt mit Personen untereinander, darüber eine Linie. Entfällt ohne Personen. */
defineProps<{
  title: string
  color: string
  people: LadvPerson[]
}>()

const text = { fontFamily: FONT, fontSize: '15px', lineHeight: '22px' }
const styles = {
  section: { padding: '16px 0 8px', borderTop: `1px solid ${COLOR.line}` },
  title: { fontFamily: FONT_DISPLAY, fontSize: '14px', lineHeight: '20px', fontWeight: '600' as const },
  person: { padding: '8px 0' },
  name: { ...text, color: COLOR.text, fontWeight: '600' as const },
  line: { ...text, color: COLOR.muted },
}
</script>

<template>
  <div
    v-if="people.length > 0"
    :style="styles.section"
  >
    <div :style="{ ...styles.title, color }">
      {{ title }} ({{ people.length }})
    </div>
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
