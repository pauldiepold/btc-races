<script setup lang="ts">
import type { ReactionTag } from '~~/shared/utils/threads/comment-reactions'

// Wer hat reagiert: je Emoji die Namen. Bleibt offen auf dem neuesten Stand.
const props = defineProps<{
  /** Reaktionen des Kommentars; leer = geschlossen. */
  reactions: ReactionTag[]
  returnFocus: () => HTMLElement | null | undefined
}>()

const emit = defineEmits<{ close: [] }>()

const open = computed({
  get: () => props.reactions.length > 0,
  set: (v) => {
    if (!v) emit('close')
  },
})

// Beim Schließen einfrieren, sonst leert sich das Sheet noch während es ausblendet.
const shown = shallowRef<ReactionTag[]>([])
watch(() => props.reactions, (reactions) => {
  if (reactions.length) shown.value = reactions
}, { immediate: true })
</script>

<template>
  <AppSheet
    v-model:open="open"
    title="Reaktionen"
    :return-focus="returnFocus"
  >
    <ul class="divide-y divide-accented">
      <li
        v-for="reaction in shown"
        :key="reaction.emoji"
        class="flex items-start gap-3 py-3"
      >
        <span class="w-8 shrink-0 text-center font-emoji text-2xl leading-6">{{ reaction.emoji }}</span>
        <span class="min-w-0 flex-1 text-base/6 text-default wrap-anywhere">{{ reaction.names.join(', ') }}</span>
        <span
          class="shrink-0 text-sm leading-6 text-muted"
          aria-hidden="true"
        >{{ reaction.count }}</span>
      </li>
    </ul>
  </AppSheet>
</template>
