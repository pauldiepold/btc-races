<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'
import type { StreamEntry } from '~~/shared/utils/comment-stream'

const props = defineProps<{
  entry: StreamEntry<CommentWithAuthor>
  canEdit: boolean
  canDelete: boolean
  canPin: boolean
  editing: boolean
  pinning: boolean
  saving: boolean
}>()

const emit = defineEmits<{
  'edit': []
  'cancel-edit': []
  'save': [body: string]
  'delete': []
  'toggle-pin': []
}>()

// Lokaler Entwurf: wird beim Wechsel in den Edit-Modus mit dem Body befüllt.
const editDraft = ref('')
watch(() => props.editing, (editing) => {
  if (editing) editDraft.value = comment.value.body
}, { immediate: true })

const comment = computed(() => props.entry.comment)
const own = computed(() => props.entry.own)
</script>

<template>
  <li
    class="group flex flex-col"
    :class="[own ? 'items-end' : 'items-start', entry.startsGroup ? 'mt-3.5 first:mt-0' : 'mt-0.5']"
  >
    <div
      v-if="entry.showName"
      class="flex items-center gap-1.5 mb-1 pl-9"
    >
      <span class="text-xs font-medium text-default">
        {{ comment.authorName ?? 'Unbekannt' }}
      </span>
      <span
        v-if="comment.authorIsAdmin"
        class="text-xs font-semibold text-primary"
      >
        Admin
      </span>
    </div>

    <div
      class="flex items-end gap-2 w-full"
      :class="own ? 'justify-end' : 'justify-start'"
    >
      <template v-if="!own">
        <UAvatar
          v-if="entry.showAvatar"
          :src="comment.authorAvatarUrl ?? undefined"
          :alt="comment.authorName ?? 'Unbekannt'"
          class="size-7 shrink-0"
          :class="comment.authorIsAdmin ? 'ring-2 ring-primary' : ''"
        />
        <span
          v-else
          class="size-7 shrink-0"
          aria-hidden="true"
        />
      </template>

      <!-- Tombstone: gelöschter Kommentar -->
      <div
        v-if="comment.deletedAt"
        class="text-xs italic text-dimmed rounded-[--ui-radius] px-3.5 py-2.5 bg-elevated/50 border border-dashed border-default max-w-[78%]"
      >
        Kommentar gelöscht
      </div>

      <!-- Inline-Edit -->
      <div
        v-else-if="editing"
        class="w-full max-w-[78%] space-y-2"
      >
        <UTextarea
          v-model="editDraft"
          :rows="3"
          autoresize
          :maxrows="10"
          class="w-full"
        />
        <div class="flex justify-end gap-2">
          <UButton
            label="Abbrechen"
            size="xs"
            color="neutral"
            variant="ghost"
            :disabled="saving"
            @click="emit('cancel-edit')"
          />
          <UButton
            label="Speichern"
            size="xs"
            color="primary"
            :loading="saving"
            @click="emit('save', editDraft)"
          />
        </div>
      </div>

      <!-- Normaler Kommentar mit Aktionen (Hover-Toolbar entfällt mit #305) -->
      <div
        v-else
        class="relative max-w-[78%]"
      >
        <ThreadsMarkdownBody
          :source="comment.body"
          class="text-sm rounded-[--ui-radius] px-3.5 py-2.5 border text-default"
          :class="own ? 'bg-primary/15 border-primary/25' : 'bg-elevated border-default'"
        />
        <div
          v-if="canEdit || canDelete || canPin"
          class="absolute -top-3 right-2 hidden gap-0.5 rounded-[--ui-radius] border border-default bg-elevated shadow-sm group-hover:flex"
        >
          <UButton
            v-if="canPin"
            :icon="comment.pinnedAt ? 'i-ph-push-pin-slash' : 'i-ph-push-pin'"
            size="xs"
            variant="ghost"
            color="neutral"
            :loading="pinning"
            :aria-label="comment.pinnedAt ? 'Kommentar abheften' : 'Kommentar anheften'"
            @click="emit('toggle-pin')"
          />
          <UButton
            v-if="canEdit"
            icon="i-ph-pencil-simple"
            size="xs"
            variant="ghost"
            color="neutral"
            aria-label="Kommentar editieren"
            @click="emit('edit')"
          />
          <UButton
            v-if="canDelete"
            icon="i-ph-trash"
            size="xs"
            variant="ghost"
            color="neutral"
            aria-label="Kommentar löschen"
            @click="emit('delete')"
          />
        </div>
      </div>
    </div>

    <span
      v-if="entry.metaLabel"
      class="text-xs text-muted mt-1"
      :class="own ? 'pr-1' : 'pl-9'"
    >
      {{ entry.metaLabel }}
    </span>
  </li>
</template>
