<script setup lang="ts">
import type { ThreadWithAuthor } from '~~/shared/types/threads'
import { postTimeLabel } from '~~/shared/utils/threads/comment-stream'
import { isAnnouncementRoom, roomTitle } from '~~/shared/utils/threads/rooms'

/**
 * Alles über dem Chat eines Beitrags: Raum, Titel, Autor, Text und die Überschrift der
 * Kommentare. Ändern sich Höhen, `ThreadPostSkeleton` nachziehen.
 */
const props = defineProps<{
  post: ThreadWithAuthor
  /** Ohne gelöschte. */
  commentCount: number
}>()

// Für die Kopfleiste: Sie zeigt den Titel, sobald dieses Element weggescrollt ist.
const titleElement = useTemplateRef<HTMLElement>('title')
defineExpose({ titleElement })

const isAnnouncement = computed(() => isAnnouncementRoom(props.post.roomSlug))
</script>

<template>
  <div>
    <article class="px-4 pt-1">
      <p
        v-if="isAnnouncement"
        class="flex items-center gap-1.5 text-sm font-semibold"
      >
        <UIcon
          name="i-ph-megaphone-fill"
          class="size-4 shrink-0"
        />
        Ankündigung
      </p>
      <p
        v-else
        class="text-sm text-muted"
      >
        {{ roomTitle(post.roomSlug) }}
      </p>

      <h1
        ref="title"
        class="mt-1 text-[26px] leading-[1.2] tracking-tight wrap-anywhere text-default lg:text-3xl"
      >
        {{ post.title }}
      </h1>

      <div class="mt-3.5 flex items-center gap-2.5">
        <UAvatar
          aria-hidden="true"
          :src="post.author?.avatarUrl ?? undefined"
          :alt="post.author?.name ?? undefined"
          :icon="post.author?.name ? undefined : 'i-ph-user'"
          class="size-9 shrink-0 bg-(--ui-border) text-[13px] text-default"
          :class="{ 'ring-2 ring-primary': post.author?.roleLabel }"
          :ui="{ fallback: 'font-bold text-inherit', icon: 'size-4.5' }"
        />
        <div class="min-w-0 leading-5">
          <p class="font-semibold wrap-anywhere">
            {{ post.author?.name ?? 'Unbekannt' }}
            <span
              v-if="post.author?.roleLabel"
              class="text-[13px] text-(--accent-text)"
            >{{ post.author.roleLabel }}</span>
          </p>
          <p class="text-sm text-muted">
            {{ postTimeLabel(post.createdAt, new Date()) }}{{ post.editedAt ? ' · bearbeitet' : '' }}
          </p>
        </div>
      </div>

      <ThreadsMarkdownBody
        :source="post.body ?? ''"
        class="mt-4 [--md-gap:0.5rem]"
      />
    </article>

    <h2 class="px-4 pt-7 pb-2.5 leading-[1.35]">
      {{ commentCount ? `Kommentare (${commentCount})` : 'Kommentare' }}
    </h2>
  </div>
</template>
