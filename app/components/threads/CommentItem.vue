<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'

const props = defineProps<{
  comment: CommentWithAuthor
  own: boolean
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
  if (editing) editDraft.value = props.comment.body
}, { immediate: true })

/** „(bearbeitet)"-Label: Body-Edit (`editedAt`) und nicht gelöscht. */
const isEdited = computed(() => !props.comment.deletedAt && props.comment.editedAt !== null)
</script>

<template>
  <li
    class="group flex flex-col"
    :class="own ? 'items-end' : 'items-start'"
  >
    <div class="flex items-center gap-2 mb-1 px-1">
      <UAvatar
        v-if="!own"
        :src="comment.authorAvatarUrl ?? undefined"
        :alt="comment.authorName ?? 'Unbekannt'"
        class="size-7"
        :class="comment.authorIsAdmin ? 'ring-2 ring-primary' : ''"
      />
      <span class="text-xs font-medium text-default">
        {{ comment.authorName ?? 'Unbekannt' }}
      </span>
      <span
        v-if="comment.authorIsAdmin"
        class="text-xs font-semibold text-primary"
      >
        Admin
      </span>
      <span class="text-xs text-muted">
        {{ relativeTime(comment.createdAt) }}
      </span>
      <span
        v-if="isEdited"
        class="text-xs text-dimmed italic"
      >
        (bearbeitet)
      </span>
    </div>

    <!-- Tombstone: gelöschter Kommentar -->
    <div
      v-if="comment.deletedAt"
      class="text-xs italic text-dimmed rounded-[--ui-radius] px-3.5 py-2.5 bg-elevated/50 border border-dashed border-default max-w-[85%]"
    >
      Kommentar gelöscht
    </div>

    <!-- Inline-Edit -->
    <div
      v-else-if="editing"
      class="w-full max-w-[85%] space-y-2"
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

    <!-- Normaler Kommentar mit Aktionen -->
    <div
      v-else
      class="relative max-w-[85%]"
    >
      <ThreadsMarkdownBody
        :source="comment.body"
        class="text-sm rounded-[--ui-radius] px-3.5 py-2.5"
        :class="own ? 'bg-primary/15 text-default' : 'bg-elevated text-default'"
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
      <UIcon
        v-if="comment.pinnedAt"
        name="i-ph-push-pin-fill"
        class="absolute -top-1.5 -left-1.5 size-3.5 text-primary"
        aria-label="Angeheftet"
      />
    </div>
  </li>
</template>
