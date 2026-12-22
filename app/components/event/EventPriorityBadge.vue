<script setup lang="ts">
const { variant = 'subtle' } = defineProps<{
  priority?: 'A' | 'B' | 'C' | null
  /** `solid`: größer und kräftig, für den Titelblock. */
  variant?: 'subtle' | 'solid'
}>()
</script>

<template>
  <span
    v-if="priority"
    role="img"
    :aria-label="`Priorität ${priority}`"
    class="shrink-0 inline-flex items-center justify-center leading-none"
    :class="variant === 'solid'
      ? 'size-[22px] rounded-sm bg-primary font-display text-sm font-bold text-on-primary'
      : 'size-5 rounded-sm bg-(--accent-bg) font-display text-[13px] font-bold text-(--accent-text)'"
  >{{ priority }}</span>
</template>
