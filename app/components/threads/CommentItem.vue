<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'
import type { StreamEntry } from '~~/shared/utils/comment-stream'

const props = defineProps<{
  entry: StreamEntry<CommentWithAuthor>
  editing: boolean
  saving: boolean
  /** Die Aktionen dieses Kommentars sind gerade geöffnet (Rahmen in Primary). */
  open: boolean
}>()

const emit = defineEmits<{
  'open': [bubble: HTMLElement]
  'cancel-edit': []
  'save': [body: string]
}>()

const comment = computed(() => props.entry.comment)
const own = computed(() => props.entry.own)

const finePointer = useFinePointer()
const bubbleEl = useTemplateRef<HTMLElement>('bubbleEl')

function inLink(e: Event): boolean {
  return e.target instanceof Element && e.target.closest('a') !== null
}

function onBubbleClick(e: MouseEvent) {
  if (inLink(e) || !bubbleEl.value) return
  emit('open', bubbleEl.value)
}

function onBubbleKeydown(e: KeyboardEvent) {
  if (e.key !== 'Enter' && e.key !== ' ') return
  // Nur, wenn die Blase selbst fokussiert ist (nicht ein Link darin).
  if (e.target !== e.currentTarget || !bubbleEl.value) return
  e.preventDefault()
  emit('open', bubbleEl.value)
}

// Lokaler Entwurf: wird beim Wechsel in den Edit-Modus mit dem Body befüllt.
const editDraft = ref('')
watch(() => props.editing, (editing) => {
  if (editing) editDraft.value = comment.value.body
}, { immediate: true })
// Wird er währenddessen gelöscht, ist das Feld weg und mit ihm der Text.
useUnsentText(() => props.editing && !comment.value.deletedAt && editDraft.value !== comment.value.body)
</script>

<template>
  <li
    class="flex flex-col"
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
        class="text-xs font-semibold text-(--accent-text)"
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
        class="text-xs italic text-dimmed rounded-sm px-3.5 py-2.5 bg-elevated/50 border border-dashed border-default max-w-[78%]"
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

      <!-- Normaler Kommentar: Tipp öffnet die Aktionen -->
      <div
        v-else
        ref="bubbleEl"
        role="button"
        tabindex="0"
        :aria-haspopup="finePointer ? 'menu' : 'dialog'"
        :aria-expanded="open"
        class="max-w-[78%] cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        @click="onBubbleClick"
        @keydown="onBubbleKeydown"
      >
        <ThreadsMarkdownBody
          :source="comment.body"
          class="text-sm rounded-sm px-3.5 py-2.5 border text-default transition-colors"
          :class="[own ? 'bg-(--own-bubble-bg)' : 'bg-elevated', open ? 'border-primary' : own ? 'border-primary/25' : 'border-default']"
        />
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
