<script setup lang="ts">
import type { ReactionTag } from '~~/shared/utils/comment-reactions'

defineProps<{
  tags: ReactionTag[]
  disabled: boolean
}>()

const emit = defineEmits<{ react: [emoji: string, active: boolean] }>()
</script>

<template>
  <ul
    aria-label="Reaktionen"
    class="flex flex-wrap gap-1.5"
  >
    <li
      v-for="tag in tags"
      :key="tag.emoji"
      class="flex"
    >
      <!-- `after`: Die Tippfläche reicht bis an die Nachbarn heran, aber nicht über sie. -->
      <button
        type="button"
        :aria-label="tag.label"
        :aria-pressed="tag.own"
        :disabled="disabled"
        class="relative flex h-7 items-center gap-1.25 rounded-full border px-2.25 font-display text-sm leading-none font-semibold after:absolute after:-inset-x-1 after:-inset-y-1.75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        :class="tag.own ? 'border-primary/50 bg-(--accent-bg-strong) text-(--accent-text)' : 'border-accented bg-elevated text-default'"
        @click="emit('react', tag.emoji, !tag.own)"
      >
        <span class="font-emoji">{{ tag.emoji }}</span>
        <span>{{ tag.count }}</span>
      </button>
    </li>
  </ul>
</template>
