<script setup lang="ts">
import { waitingJobsHint } from '~~/shared/utils/notification/notification-job-list'

/** Über der Liste, solange im Versand etwas wartet. */
const props = defineProps<{
  /** So viele Versände warten. */
  count: number
  sending: boolean
}>()

defineEmits<{ send: [] }>()

const { isLive } = useRuntimeConfig().public
const hint = computed(() => waitingJobsHint(props.count, isLive))
</script>

<template>
  <section
    aria-label="Wartet auf den Versand"
    class="mt-3 mr-[max(1rem,env(safe-area-inset-right))] mb-1 ml-[max(1rem,env(safe-area-inset-left))] flex items-center gap-3 rounded-md bg-muted py-2.5 pr-2.5 pl-3.5 lg:mx-4"
  >
    <UIcon
      name="i-ph-hourglass-medium"
      class="size-[22px] shrink-0 text-(--surface-text-muted)"
    />
    <p class="min-w-0 flex-1">
      <span class="block font-semibold">{{ hint.title }}</span>
      <span class="block text-sm text-(--surface-text-muted)">{{ hint.description }}</span>
    </p>
    <!-- `after`: Tippfläche von 44 px -->
    <UButton
      label="Jetzt senden"
      :loading="sending"
      class="relative h-9 shrink-0 font-semibold after:absolute after:inset-x-0 after:-inset-y-1"
      @click="$emit('send')"
    />
  </section>
</template>
