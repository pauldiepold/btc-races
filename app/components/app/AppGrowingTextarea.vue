<script setup lang="ts">
/**
 * Mehrzeiliges Feld, das mit dem Text wächst: Es scrollt die Seite, nicht das Feld. Die Höhe
 * kommt von einer unsichtbaren Kopie des Texts. Messen und Setzen (`autoresize`) ließe die Seite
 * bei jedem Buchstaben kurz schrumpfen, und am Seitenende spränge sie. Mindesthöhe per `class`.
 */
const text = defineModel<string>({ required: true })

const field = useTemplateRef('field')
const copy = useTemplateRef<HTMLElement>('copy')
const textarea = () => field.value?.textareaRef ?? null

defineExpose({ focus: () => textarea()?.focus() })

// Nuxt UI setzt ab `md` 14 px. Kopie und Feld brauchen dieselbe Schrift, und unter 16 px zoomt das iPad.
const TEXT_CLASS = 'px-3 py-2.75 text-base/6 md:text-base/6 whitespace-pre-wrap wrap-anywhere'

// ─── Schreibmarke ─────────────────────────────────────────────────────────────
// Safari hält sie nur über der Tastatur, nicht über einem festen Fußbereich davor. Wie viel Platz
// der braucht, steht in `scroll-padding-bottom` (`AppFormPage`).
const CARET_MARGIN = 8

function keepCaretVisible() {
  const input = textarea()
  const content = copy.value?.firstChild
  if (!input || !content || document.activeElement !== input) return
  // Wo die Marke steht, verrät das Zeichen danach in der Kopie. Am Ende folgt dort noch eine Zeile.
  const range = document.createRange()
  range.setStart(content, input.selectionEnd)
  range.setEnd(content, input.selectionEnd + 1)
  const caret = range.getBoundingClientRect()
  if (!caret.height) return
  const root = document.documentElement
  const limit = window.innerHeight - (Number.parseFloat(getComputedStyle(root).scrollPaddingBottom) || 0)
  const hidden = caret.bottom + CARET_MARGIN - limit
  if (hidden > 0) window.scrollBy({ top: hidden, behavior: 'instant' })
}

watch(text, keepCaretVisible, { flush: 'post' })

// Geht die Tastatur auf, rückt der Fußbereich im selben Moment hoch.
const focused = ref(false)
const area = useAreaAboveKeyboard(focused)
watch(() => area.value?.height, () => requestAnimationFrame(keepCaretVisible))
</script>

<template>
  <UTextarea
    ref="field"
    v-model="text"
    :rows="1"
    class="grid items-stretch *:[grid-area:1/1]"
    :ui="{ base: `resize-none ring-(--field-border) ${TEXT_CLASS}` }"
    @focus="focused = true"
    @blur="focused = false"
  >
    <!-- Safari auf dem iPhone rückt Text in Feldern um 3 px ein. -->
    <div
      ref="copy"
      aria-hidden="true"
      class="invisible supports-[-webkit-touch-callout:none]:px-3.75"
      :class="TEXT_CLASS"
    >
      {{ `${text}\n\u200B` }}
    </div>
  </UTextarea>
</template>
