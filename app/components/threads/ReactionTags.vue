<script setup lang="ts">
import type { ReactionTag } from '~~/shared/utils/threads/comment-reactions'

const props = defineProps<{
  tags: ReactionTag[]
  /** Wer nicht reagieren darf, kann trotzdem nachsehen, wer reagiert hat. */
  disabled: boolean
}>()

const emit = defineEmits<{
  'react': [emoji: string, active: boolean]
  /** Langes Drücken auf ein Etikett */
  'show-members': [tag: HTMLElement]
}>()

const finePointer = useFinePointer()
const { onPointerdown, onTouchend } = useLongPress(el => emit('show-members', el))

function onClick(tag: ReactionTag) {
  if (!props.disabled) emit('react', tag.emoji, !tag.own)
}
</script>

<template>
  <ul
    aria-label="Reaktionen"
    class="flex flex-wrap gap-1.5 select-none"
  >
    <li
      v-for="tag in tags"
      :key="tag.emoji"
      class="flex"
    >
      <!-- Nur mit Maus: Am Handy öffnete ihn sonst der Fokus, der nach dem Sheet zurückkommt. -->
      <UTooltip
        :text="tag.names.join(', ')"
        :disabled="!finePointer"
        :ui="{ content: 'h-auto max-w-64', text: 'whitespace-normal wrap-anywhere' }"
      >
        <!-- `after`: Die Tippfläche reicht bis an die Nachbarn heran, aber nicht über sie. -->
        <button
          type="button"
          :aria-label="tag.label"
          :aria-pressed="tag.own"
          :aria-disabled="disabled || undefined"
          class="relative flex h-7 items-center gap-1.25 rounded-full border px-2.25 font-display text-sm leading-none font-semibold select-none [-webkit-touch-callout:none] after:absolute after:-inset-x-1 after:-inset-y-1.75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          :class="[
            tag.own ? 'border-primary/50 bg-(--accent-bg-strong) text-(--accent-text)' : 'border-accented bg-elevated text-default',
            disabled ? 'cursor-default' : '',
          ]"
          @click="onClick(tag)"
          @pointerdown="onPointerdown"
          @touchend="onTouchend"
        >
          <span class="font-emoji">{{ tag.emoji }}</span>
          <span>{{ tag.count }}</span>
        </button>
      </UTooltip>
    </li>
  </ul>
</template>
