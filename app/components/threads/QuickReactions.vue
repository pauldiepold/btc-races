<script setup lang="ts">
import { OWN_EMOJI_CLASS, type QuickReaction } from '~~/shared/utils/threads/comment-reactions'

// Schnelle Emojis über den Aktionen im Sheet. Am Desktop stehen sie als Einträge im Menü
// (`ThreadsCommentActionsMenu`), damit die Pfeiltasten sie erreichen.
defineProps<{ reactions: QuickReaction[] }>()

const emit = defineEmits<{ react: [emoji: string, active: boolean], more: [] }>()
</script>

<template>
  <div
    role="group"
    aria-label="Reagieren"
    class="grid max-w-md grid-cols-[repeat(6,minmax(0,--spacing(13.5)))] justify-between gap-2"
  >
    <button
      v-for="{ emoji, own } in reactions"
      :key="emoji"
      type="button"
      :aria-pressed="own"
      class="flex aspect-square items-center justify-center rounded-full font-emoji text-[27px] leading-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      :class="own ? OWN_EMOJI_CLASS : 'bg-accented'"
      @click="emit('react', emoji, !own)"
    >
      {{ emoji }}
    </button>
    <button
      type="button"
      aria-label="Alle Emojis"
      class="flex aspect-square items-center justify-center rounded-full bg-accented focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      @click="emit('more')"
    >
      <UIcon
        name="i-ph-plus"
        class="size-5.5"
      />
    </button>
  </div>
</template>
