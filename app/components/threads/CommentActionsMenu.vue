<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { CommentAction, CommentSelectKind } from '~~/shared/utils/comment-actions'
import type { QuickReaction } from '~~/shared/utils/comment-reactions'
import { commentActionMenuItems } from '~~/shared/utils/comment-actions'

// Desktop-Variante der Kommentar-Aktionen (Maus): Dropdown an der Blase statt
// Sheet. Gleiche Props/Events wie `ThreadsCommentActions`; keine eigene
// Rechte-Logik, die Liste kommt fertig als `actions`.
const props = defineProps<{
  /** Id des geöffneten Kommentars; `null` = geschlossen. */
  commentId: number | null
  actions: CommentAction[]
  /** Schnelle Emojis über den Aktionen; leer, wenn man nicht reagieren kann. */
  reactions: QuickReaction[]
  /** Alle Emojis, mit denen man schon reagiert hat. */
  ownEmojis: string[]
  /** Blase: Anker des Menüs und Ziel der Fokus-Rückgabe. */
  anchor: HTMLElement | null
}>()

const emit = defineEmits<{
  close: []
  select: [kind: CommentSelectKind, commentId: number]
  delete: [commentId: number]
  react: [emoji: string, active: boolean, commentId: number]
}>()

const { confirming, skipNextFocusReturn, reset, returnFocus } = useCommentActionFlow(() => props.anchor)

// Id beim Öffnen einfrieren: Das Menü meldet `close`, bevor die Lösch-Bestätigung
// aufgeht — Auswahl und Bestätigung dürfen danach nicht mehr an `commentId` hängen.
const shownId = ref<number | null>(null)

/** `next`: Das Menü schließt gerade, danach kommen alle Emojis. */
const emojiStep = ref<'closed' | 'next' | 'open'>('closed')
const pickerOpen = computed({
  get: () => props.commentId !== null && emojiStep.value === 'open',
  set: (v) => {
    if (!v) emit('close')
  },
})
useSheetHistory(pickerOpen)

const menuOpen = computed({
  get: () => props.commentId !== null && !confirming.value && emojiStep.value === 'closed',
  set: (v) => {
    // Der Kommentar bleibt offen, wenn die Auswahl folgt.
    if (!v && emojiStep.value === 'closed') emit('close')
  },
})
const modalOpen = computed({
  get: () => confirming.value && shownId.value !== null,
  set: (v) => {
    if (!v) closeConfirm()
  },
})

/** Öffnet erst, wenn das Menü zu ist und den Fokus abgegeben hat. */
let afterClose: 'delete' | 'reactions' | null = null

// Unsichtbarer Trigger deckt die Blase ab (Dokument-Koordinaten, scrollt mit).
const box = ref({ top: 0, left: 0, width: 0, height: 0 })
function measure() {
  const el = props.anchor
  if (props.commentId === null || !el?.isConnected) return
  const r = el.getBoundingClientRect()
  box.value = { top: r.top + window.scrollY, left: r.left + window.scrollX, width: r.width, height: r.height }
}
watch(() => [props.commentId, props.anchor] as const, ([id, el]) => {
  if (id === null || !el) return
  shownId.value = id
  measure()
  reset()
  afterClose = null
  emojiStep.value = 'closed'
}, { flush: 'sync' })

// Layout kann sich bei offenem Menü verschieben (Resize, Polling-Updates).
watch(() => props.actions, () => nextTick(measure))
onMounted(() => {
  window.addEventListener('resize', measure)
  // Die Liste kann sich ohne Prop-Änderung verschieben: Body-Größe beobachten.
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
  ro?.observe(document.body)
  onBeforeUnmount(() => {
    window.removeEventListener('resize', measure)
    ro?.disconnect()
  })
})

// Beim Schließen einfrieren, sonst leert sich das Menü noch während es ausblendet.
const shownActions = shallowRef<CommentAction[]>([])
const shownReactions = shallowRef<QuickReaction[]>([])
const shownOwnEmojis = shallowRef<string[]>([])
watch([() => props.commentId, () => props.actions, () => props.reactions, () => props.ownEmojis], ([id, actions, reactions, own]) => {
  if (id === null) return
  shownActions.value = actions
  shownReactions.value = reactions
  shownOwnEmojis.value = own
}, { immediate: true, flush: 'sync' })

const actionItems = computed<DropdownMenuItem[]>(() =>
  commentActionMenuItems(shownActions.value).map(i => ({
    label: i.hint ? `${i.label} (${i.hint})` : i.label,
    icon: i.icon,
    color: i.color,
    ui: i.iconClass ? { itemLeadingIcon: i.iconClass } : undefined,
    onSelect: () => {
      if (i.kind === 'delete' || i.kind === 'reactions') {
        afterClose = i.kind
        return
      }
      if (shownId.value === null) return
      if (i.kind === 'reply' || i.kind === 'edit') skipNextFocusReturn()
      emit('select', i.kind, shownId.value)
    },
  })),
)

const allEmojisItem: DropdownMenuItem = {
  label: 'Alle Emojis',
  icon: 'i-ph-plus',
  class: 'data-highlighted:bg-accented',
  ui: {
    item: 'size-9 items-center justify-center rounded-full p-0 before:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid',
    itemWrapper: 'sr-only',
    itemLeadingIcon: 'text-default',
    itemTrailing: 'hidden',
  },
  onSelect: () => {
    emojiStep.value = 'next'
  },
}

const reactionItems = computed<DropdownMenuItem[]>(() =>
  shownReactions.value.map(({ emoji, own }) => ({
    type: 'checkbox',
    label: emoji,
    checked: own,
    class: own ? 'bg-(--accent-bg-strong) ring-2 ring-primary ring-inset' : 'data-highlighted:bg-accented',
    ui: {
      item: 'size-9 items-center justify-center rounded-full p-0 text-xl leading-none before:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid',
      itemWrapper: 'flex-none',
      itemLabel: 'overflow-visible font-emoji',
      itemTrailing: 'hidden',
    },
    onSelect: () => {
      if (shownId.value !== null) emit('react', emoji, !own, shownId.value)
    },
  })),
)

const items = computed(() => reactionItems.value.length ? [[...reactionItems.value, allEmojisItem], actionItems.value] : [actionItems.value])
/** Die Emojis bilden die erste Gruppe und stehen nebeneinander. */
const menuUi = computed(() => reactionItems.value.length ? { group: 'first:flex first:gap-1 first:p-1.5' } : undefined)

// Das Menü kennt nur Hoch und Runter. In der Reihe mit den Emojis geht es auch seitwärts.
function onKeydown(event: KeyboardEvent) {
  if (!menuOpen.value || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
  const current = document.activeElement
  if (!current?.parentElement?.querySelector(':scope > [role=menuitemcheckbox]')) return
  const next = event.key === 'ArrowLeft' ? current.previousElementSibling : current.nextElementSibling
  event.preventDefault()
  if (next instanceof HTMLElement) next.focus()
}
onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))

function onMenuCloseAutoFocus(e: Event) {
  e.preventDefault()
  const next = afterClose
  afterClose = null
  if (next === 'delete') {
    confirming.value = true
    return
  }
  if (next === 'reactions') {
    if (shownId.value !== null) emit('select', next, shownId.value)
    return
  }
  if (emojiStep.value === 'next') {
    emojiStep.value = 'open'
    return
  }
  returnFocus()
}

function onPickerCloseAutoFocus(e: Event) {
  e.preventDefault()
  returnFocus()
}

const pickerContent = {
  'side': 'bottom' as const,
  'align': 'start' as const,
  // Kennt der Typ nicht, kommt aber am Popover an.
  'aria-label': 'Mit Emoji reagieren',
  'onCloseAutoFocus': onPickerCloseAutoFocus,
}

function react(emoji: string, active: boolean) {
  if (shownId.value !== null) emit('react', emoji, active, shownId.value)
}

function confirmDelete() {
  if (shownId.value === null) return
  skipNextFocusReturn()
  emit('delete', shownId.value)
  confirming.value = false
}

function closeConfirm() {
  confirming.value = false
  emit('close')
}
</script>

<template>
  <Teleport to="body">
    <UDropdownMenu
      v-model:open="menuOpen"
      :items="items"
      :ui="menuUi"
      :content="{ side: 'bottom', align: 'start', onCloseAutoFocus: onMenuCloseAutoFocus }"
    >
      <span
        aria-hidden="true"
        class="absolute pointer-events-none"
        :style="{ top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px` }"
      />
    </UDropdownMenu>
  </Teleport>

  <UPopover
    v-model:open="pickerOpen"
    modal
    :reference="anchor ?? undefined"
    :content="pickerContent"
    :ui="{ content: 'flex h-105 max-h-(--reka-popover-content-available-height) w-88 flex-col p-3 lining-nums' }"
  >
    <template #content>
      <ThreadsEmojiPicker
        :own="shownOwnEmojis"
        class="flex-1"
        @react="react"
      />
    </template>
  </UPopover>

  <UModal
    v-model:open="modalOpen"
    title="Kommentar löschen?"
    :close="false"
    :ui="{ content: 'max-w-sm', header: 'sr-only' }"
    @after:leave="returnFocus"
  >
    <template #body>
      <ThreadsCommentDeleteConfirm
        @cancel="closeConfirm"
        @confirm="confirmDelete"
      />
    </template>
  </UModal>
</template>
