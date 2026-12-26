<script setup lang="ts">
import { commentPreview } from '~~/shared/utils/threads/comment-preview'
import { markdownToLine } from '~~/shared/utils/markdown'
import { eventCommentsPath } from '~~/shared/utils/threads/thread-reference'

/** Vorschau der Kommentare: angehefteter und neuester, ein Tipp führt in den Chat (ADR 0008). */
const props = defineProps<{ eventId: string }>()

const headingId = useId()
const { user } = useUserSession()
const { loaded, thread, comments, reload, fromCache } = useEventThread(props.eventId)
await loaded

const preview = computed(() => commentPreview({
  comments: comments.value,
  ownUserId: user.value?.id ?? null,
}))
const chatPath = computed(() => eventCommentsPath(props.eventId))

// Vom Chat zurück steht der letzte Stand sofort da und wird danach aktualisiert.
onMounted(() => {
  if (fromCache) reload()
})
usePolledComments(() => thread.value?.id ?? null, comments)
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="pt-5.5"
  >
    <!-- Die Fläche beim Antippen reicht unten in den Abstand zum nächsten Abschnitt. -->
    <NuxtLink
      :to="chatPath"
      class="relative -mb-3 block pb-3 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented"
    >
      <div class="flex min-h-11 items-center justify-between gap-3 px-4">
        <h2
          :id="headingId"
          class="text-[22px] leading-[1.35] font-bold tracking-[-0.02em]"
        >
          Kommentare
          <span
            v-if="preview.count"
            class="font-medium text-muted"
          >{{ preview.count }}</span>
        </h2>
        <UIcon
          name="i-ph-caret-right"
          class="size-[18px] shrink-0 text-muted"
        />
      </div>

      <div class="space-y-3 px-4 pt-1.5">
        <!-- Ohne geladene Kommentare bleibt wenigstens der Weg in den Chat. -->
        <span
          v-if="!preview.count"
          class="block text-muted"
        >{{ thread ? 'Noch keine. Schreib den ersten.' : 'Alle Kommentare' }}</span>

        <span
          v-if="preview.pinned"
          class="flex gap-2.5 rounded-sm bg-(--accent-bg) px-3 py-2.5"
        >
          <UIcon
            name="i-ph-push-pin-fill"
            class="mt-0.5 size-4 shrink-0 text-primary"
          />
          <span class="min-w-0 flex-1">
            <span class="sr-only">Angeheftet:</span>
            <span class="block truncate text-sm text-(--surface-text-muted)">
              <span class="font-semibold">{{ preview.pinned.authorName ?? 'Unbekannt' }}</span>
              <template v-if="preview.pinned.authorRoleLabel"> · {{ preview.pinned.authorRoleLabel }}</template>
            </span>
            <span class="line-clamp-3 wrap-anywhere">{{ markdownToLine(preview.pinned.body) }}</span>
          </span>
        </span>

        <span
          v-if="preview.latest"
          class="flex items-center gap-2.5"
        >
          <UAvatar
            aria-hidden="true"
            :src="preview.latest.comment.authorAvatarUrl ?? undefined"
            :alt="preview.latest.comment.authorName ?? 'Unbekannt'"
            class="size-8 shrink-0 bg-(--ui-border) text-default"
            :ui="{ fallback: 'font-bold text-inherit' }"
          />
          <span class="min-w-0 flex-1 truncate">
            <span class="font-semibold">{{ preview.latest.author }}:</span>
            {{ markdownToLine(preview.latest.comment.body) }}
          </span>
        </span>
      </div>
    </NuxtLink>
  </section>
</template>
