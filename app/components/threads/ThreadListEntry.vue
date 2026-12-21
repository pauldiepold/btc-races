<script setup lang="ts">
import type { ThreadListItem } from '~~/shared/types/threads'
import { roomTitle } from '~~/shared/utils/rooms'
import { EVENT_THREAD_LABEL, threadPath } from '~~/shared/utils/thread-reference'

/**
 * Eintrag eines Threads in Listen. Event-Threads erscheinen als Verweis auf das Event
 * (Kalender-Icon, Datum, „Kommentare zum Event“) und führen zu den Kommentaren der Event-Seite.
 * `compact` = eine schmale Zeile (Startseiten-Block „Neue Beiträge“).
 */
const props = defineProps<{
  thread: ThreadListItem
  compact?: boolean
}>()

const to = computed(() => threadPath(props.thread))
const title = computed(() => props.thread.event ? props.thread.event.name : props.thread.title)

function excerpt(body: string | null): string {
  if (!body) return ''
  const text = body.trim()
  return text.length > 160 ? `${text.slice(0, 160)}…` : text
}
</script>

<template>
  <NuxtLink
    v-if="compact"
    :to="to"
    class="flex items-center gap-2 px-1 py-1.5 text-sm rounded-[--ui-radius] transition hover:bg-elevated/70"
  >
    <UIcon
      :name="thread.event ? 'i-ph-calendar-blank' : 'i-ph-chats-circle'"
      class="size-4 shrink-0 text-muted"
    />
    <span class="font-medium text-highlighted truncate">{{ title }}</span>
    <span class="text-xs text-muted shrink-0 ml-auto">{{ relativeTime(thread.lastActivityAt) }}</span>
    <span class="text-xs text-muted inline-flex items-center gap-1 shrink-0">
      <UIcon
        name="i-ph-chat-circle"
        class="size-3.5"
      />
      {{ thread.commentCount }}
    </span>
  </NuxtLink>

  <NuxtLink
    v-else
    :to="to"
    class="block rounded-[--ui-radius] border border-default p-4 transition hover:bg-elevated/70"
    :class="thread.event ? 'bg-primary/5 border-primary/30' : 'bg-elevated/40'"
  >
    <div class="flex items-center gap-2 mb-1">
      <UBadge
        :label="roomTitle(thread.roomSlug)"
        color="neutral"
        variant="subtle"
        size="sm"
      />
      <span class="text-xs text-muted">
        {{ relativeTime(thread.lastActivityAt) }}
      </span>
      <span class="text-xs text-muted inline-flex items-center gap-1 ml-auto">
        <UIcon
          name="i-ph-chat-circle"
          class="size-3.5"
        />
        {{ thread.commentCount }}
      </span>
    </div>

    <template v-if="thread.event">
      <p class="font-semibold text-highlighted inline-flex items-center gap-2">
        <UIcon
          name="i-ph-calendar-blank"
          class="size-4 text-primary shrink-0"
        />
        {{ thread.event.name }}
      </p>
      <p class="text-sm text-muted mt-1 inline-flex items-center gap-3 flex-wrap">
        <span v-if="thread.event.date">{{ formatDate(thread.event.date) }}</span>
        <span
          v-if="thread.event.location"
          class="inline-flex items-center gap-1"
        >
          <UIcon
            name="i-ph-map-pin"
            class="size-3.5"
          />
          {{ thread.event.location }}
        </span>
      </p>
      <p class="text-xs text-primary mt-2">
        {{ EVENT_THREAD_LABEL }} →
      </p>
    </template>
    <template v-else>
      <p class="font-semibold text-highlighted">
        {{ title }}
      </p>
      <p
        v-if="excerpt(thread.body)"
        class="text-sm text-muted mt-1 line-clamp-2"
      >
        {{ excerpt(thread.body) }}
      </p>
    </template>
  </NuxtLink>
</template>
