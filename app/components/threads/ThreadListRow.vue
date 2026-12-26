<script setup lang="ts">
import type { ThreadListItem } from '~~/shared/types/threads'
import { isAnnouncementRoom } from '~~/shared/utils/threads/rooms'
import { eventDateTile } from '~~/shared/utils/event/event-date-block'
import { threadRowLabel, threadRowOrigin, threadRowPreview, threadRowTime } from '~~/shared/utils/threads/thread-list'
import { threadPath } from '~~/shared/utils/threads/thread-reference'

/**
 * Beitrag oder Event-Thread in der Liste. Die ganze Zeile ist ein Link, daher nur
 * Fließelemente (`span`). `relative` wegen des `sr-only`-Texts, siehe `EventListRow`.
 * Ändern sich Höhen, `ThreadListSkeleton` nachziehen.
 */
const props = defineProps<{
  thread: ThreadListItem
  today: Date
  /** Suchbegriff. Steht er nur im Text, zeigt Zeile 2 die Fundstelle. */
  search: string
  /** Trennlinie zur nächsten Zeile, sie beginnt am Text. */
  divider: boolean
}>()

const { user } = useUserSession()

const event = computed(() => props.thread.event)
const isAnnouncement = computed(() => isAnnouncementRoom(props.thread.roomSlug))
const preview = computed(() => threadRowPreview(props.thread, user.value?.id ?? null, props.search))
const origin = computed(() => threadRowOrigin(props.thread, props.today))
const label = computed(() => threadRowLabel(props.thread))
const time = computed(() => threadRowTime(props.thread.lastActivityAt, props.today))
</script>

<template>
  <NuxtLink
    :to="threadPath(thread)"
    class="relative flex gap-3.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-default transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-accented lg:px-4"
  >
    <span
      aria-hidden="true"
      class="shrink-0 pt-4"
    >
      <EventDateTile
        v-if="event"
        :tile="eventDateTile(event, today)"
        small
      />
      <UAvatar
        v-else
        :src="thread.author?.avatarUrl ?? undefined"
        :alt="thread.author?.name ?? undefined"
        :icon="thread.author?.name ? undefined : 'i-ph-user'"
        class="size-10 bg-(--ui-border) text-sm text-default"
        :ui="{ fallback: 'font-bold text-inherit', icon: 'size-5' }"
      />
    </span>

    <span
      class="min-w-0 flex-1 py-4 text-muted"
      :class="{ 'border-b border-accented': divider }"
    >
      <span
        v-if="!event"
        class="sr-only"
      >{{ `${thread.author?.name ?? 'Unbekannt'}: ` }}</span>
      <span
        class="text-[17px] leading-[23px] font-semibold text-pretty wrap-anywhere"
        :class="[event ? 'block' : 'line-clamp-2', event?.cancelled ? 'line-through' : 'text-default']"
      >{{ event ? event.name : thread.title }}</span>

      <span class="mt-[3px] block truncate text-[15px] leading-[21px]">{{ preview }}</span>

      <span class="mt-[7px] flex items-center gap-2.5 text-[13px] leading-[18px]">
        <span class="min-w-0 flex-1 truncate">
          <template v-if="event?.cancelled"><span class="font-semibold text-(--status-negative)">Abgesagt</span> · </template>
          <!-- Das Datum steht im Blatt, vorgelesen wird es hier. -->
          <template v-if="event?.date"><span class="sr-only">{{ origin }}</span><span aria-hidden="true">{{ label }}</span></template>
          <span
            v-else
            :class="{ 'font-semibold text-default': isAnnouncement }"
          >{{ label }}</span> · {{ time }}
        </span>
        <span
          v-if="thread.commentCount"
          role="img"
          :aria-label="thread.commentCount === 1 ? '1 Kommentar' : `${thread.commentCount} Kommentare`"
          class="inline-flex shrink-0 items-center gap-1 font-display font-medium"
        >
          <UIcon
            name="i-ph-chat-circle"
            class="size-[15px]"
          />
          {{ thread.commentCount }}
        </span>
      </span>
    </span>
  </NuxtLink>
</template>
