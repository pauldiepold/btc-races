<script setup lang="ts">
import { commitmentLine } from '~~/shared/utils/registration/commitment-line'
import type { StreamCommitments } from '~~/shared/utils/threads/comment-stream'

/** Zeile „Robin ist dabei“ im Verlauf eines Events. Ein Tipp führt zu den Anmeldungen. */
const props = defineProps<{
  people: StreamCommitments['people']
  ownUserId: number | null
}>()

const emit = defineEmits<{ select: [] }>()

const line = computed(() => commitmentLine(props.people, props.ownUserId))
</script>

<template>
  <li class="mt-4">
    <!-- Die Tippfläche ragt oben und unten in den Abstand hinein. -->
    <button
      type="button"
      aria-haspopup="dialog"
      class="-my-2.5 flex min-h-11 w-full items-center gap-2.5 rounded-md text-left text-sm leading-5 text-toned transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented"
      @click="emit('select')"
    >
      <span class="flex w-8.5 shrink-0 justify-center">
        <span class="flex size-6 items-center justify-center rounded-full bg-(--status-positive-bg) text-(--status-positive)">
          <UIcon
            name="i-ph-check-bold"
            class="size-3.5"
          />
        </span>
      </span>
      <span class="min-w-0 wrap-anywhere">
        <b class="font-bold text-highlighted">{{ line.names }}</b>
        <template v-if="line.last"> und <b class="font-bold text-highlighted">{{ line.last }}</b></template>
        {{ line.predicate }}
      </span>
    </button>
  </li>
</template>
