<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'
import type { StreamEntry } from '~~/shared/utils/threads/comment-stream'
import type { ReactionTag } from '~~/shared/utils/threads/comment-reactions'

const props = defineProps<{
  entry: StreamEntry<CommentWithAuthor>
  editing: boolean
  saving: boolean
  /** Die Aktionen dieses Kommentars sind gerade geöffnet. */
  open: boolean
  /** Leuchtet kurz auf, nachdem ein Zitat hierher geführt hat. */
  highlighted: boolean
  reactions: ReactionTag[]
  canReact: boolean
}>()

const emit = defineEmits<{
  'open': [bubble: HTMLElement]
  'cancel-edit': []
  /** Tipp auf das Zitat */
  'show-original': [commentId: number, viaKeyboard: boolean]
  'save': [body: string]
  'react': [emoji: string, active: boolean]
  /** Nachsehen, wer reagiert hat. Danach geht der Fokus ans erste Ziel, das es noch gibt. */
  'show-reactions': [focusTargets: HTMLElement[]]
}>()

const comment = computed(() => props.entry.comment)
const own = computed(() => props.entry.own)

/** Angeheftet gewinnt, auch beim eigenen Kommentar. */
const bubbleClass = computed(() => {
  if (props.entry.largeEmoji) return 'font-emoji text-[44px] leading-13'
  const surface = props.entry.pinned ? 'bg-(--accent-bg)' : own.value ? 'bg-(--accent-bg-strong)' : 'bg-accented'
  return `px-3.25 pt-2 pb-2.25 text-base/5.5 text-default ${surface}`
})

const finePointer = useFinePointer()
/** Am Handy bleibt der offene Kommentar stattdessen hell, während der Rest dunkel wird. */
const ringClass = computed(() => props.highlighted ? 'ring-2 ring-primary' : props.open && finePointer.value ? 'ring-1 ring-primary' : '')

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

const tagsEl = useTemplateRef<HTMLElement>('tagsEl')

async function onReact(emoji: string, active: boolean) {
  const hadFocus = tagsEl.value?.contains(document.activeElement)
  emit('react', emoji, active)
  await nextTick()
  // Mit der letzten Reaktion verschwindet das Etikett und mit ihm der Fokus.
  if (hadFocus && !tagsEl.value?.contains(document.activeElement)) bubbleEl.value?.focus({ preventScroll: true })
}

function onShowMembers(tag: HTMLElement) {
  emit('show-reactions', bubbleEl.value ? [tag, bubbleEl.value] : [tag])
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
  <!-- `scroll-mt`: Hinter Kopfleiste und angehefteter Zeile hervor, wenn ein Zitat hierher springt. -->
  <li
    :data-comment-id="comment.id"
    class="flex scroll-mt-32 gap-2.5"
    :class="[own ? 'justify-end' : '', entry.startsGroup ? 'mt-4.5 first:mt-0' : 'mt-0.75']"
  >
    <template v-if="!own">
      <UAvatar
        v-if="entry.startsGroup"
        :src="comment.authorAvatarUrl ?? undefined"
        :alt="comment.authorName ?? 'Unbekannt'"
        class="mt-px size-8.5 shrink-0 bg-(--ui-border) text-xs text-default"
        :class="{ 'ring-2 ring-primary': comment.authorRoleLabel }"
        :ui="{ fallback: 'font-bold text-inherit' }"
      />
      <span
        v-else
        class="w-8.5 shrink-0"
        aria-hidden="true"
      />
    </template>

    <div
      class="flex min-w-0 flex-1 flex-col"
      :class="own ? 'items-end' : 'items-start'"
    >
      <p
        v-if="entry.startsGroup"
        class="mb-1 flex max-w-full items-center gap-1.5 text-sm leading-5"
      >
        <template v-if="!own">
          <span class="truncate font-bold">{{ comment.authorName ?? 'Unbekannt' }}</span>
          <span
            v-if="comment.authorRoleLabel"
            class="shrink-0 font-bold text-(--accent-text)"
          >{{ comment.authorRoleLabel }}</span>
        </template>
        <span class="shrink-0 text-[13px] text-muted">{{ entry.timeLabel }}</span>
      </p>

      <!-- Tombstone: gelöschter Kommentar -->
      <div
        v-if="comment.deletedAt"
        tabindex="-1"
        class="rounded-md transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary border border-dashed border-accented px-3.25 pt-2 pb-2.25 text-base/5.5 text-muted italic"
        :class="ringClass"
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
        class="relative max-w-[min(100%,--spacing(75))]"
      >
        <!-- Liegt über dem Zitat statt in der Blase: Screenreader erreichen keinen Button in einem Button. -->
        <button
          v-if="entry.quote"
          type="button"
          class="absolute inset-x-2 z-1 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          :class="entry.quote.deleted ? 'top-0.5 h-11' : 'top-2.25 h-12.25'"
          @click="emit('show-original', entry.quote.commentId, $event.detail === 0)"
        >
          <span class="sr-only">Zum zitierten Kommentar: {{ entry.quote.author }} {{ entry.quote.text }}</span>
        </button>
        <div
          ref="bubbleEl"
          role="button"
          tabindex="0"
          :aria-haspopup="finePointer ? 'menu' : 'dialog'"
          :aria-expanded="open"
          class="relative cursor-pointer rounded-md transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          :class="[bubbleClass, ringClass]"
          @click="onBubbleClick"
          @keydown="onBubbleKeydown"
        >
          <span
            v-if="entry.pinned"
            class="sr-only"
          >Angeheftet:</span>
          <div
            v-if="entry.quote"
            aria-hidden="true"
            class="-mx-1.25 mt-px mb-1.75 rounded-sm bg-default/60 px-2.25 pt-1.25 pb-1.5 text-sm/4.75 dark:bg-default/30"
          >
            <p
              v-if="entry.quote.author"
              class="truncate font-bold"
            >
              {{ entry.quote.author }}
            </p>
            <p
              class="truncate"
              :class="entry.quote.deleted ? 'italic' : 'text-toned'"
            >
              {{ entry.quote.text }}
            </p>
          </div>
          <template v-if="entry.largeEmoji">
            {{ comment.body }}
          </template>
          <ThreadsMarkdownBody
            v-else
            :source="comment.body"
          />
        </div>
      </div>

      <span
        v-if="entry.editedBelow"
        class="mt-1 text-xs text-muted"
      >
        bearbeitet
      </span>

      <div
        v-if="reactions.length"
        ref="tagsEl"
        class="mt-1.25"
      >
        <ThreadsReactionTags
          :tags="reactions"
          :disabled="!canReact"
          :class="own ? 'justify-end' : ''"
          @react="onReact"
          @show-members="onShowMembers"
        />
      </div>
    </div>
  </li>
</template>
