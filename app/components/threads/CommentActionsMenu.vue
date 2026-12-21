<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { CommentAction, CommentActionKind } from '~~/shared/utils/comment-actions'
import { commentActionMenuItems } from '~~/shared/utils/comment-actions'

// Desktop-Variante der Kommentar-Aktionen (Maus): Dropdown an der Blase statt
// Sheet. Gleiche Props/Events wie `ThreadsCommentActions`; keine eigene
// Rechte-Logik, die Liste kommt fertig als `actions`.
const props = defineProps<{
  /** Id des geöffneten Kommentars; `null` = geschlossen. */
  commentId: number | null
  actions: CommentAction[]
  /** Blase: Anker des Menüs und Ziel der Fokus-Rückgabe. */
  anchor: HTMLElement | null
}>()

const emit = defineEmits<{
  close: []
  select: [kind: Exclude<CommentActionKind, 'delete'>]
  delete: []
}>()

const menuOpen = computed({
  get: () => props.commentId !== null && !confirming.value,
  set: (v) => {
    if (!v && !confirming.value) emit('close')
  },
})
const confirming = ref(false)
const modalOpen = computed({
  get: () => confirming.value && props.commentId !== null,
  set: (v) => {
    if (!v) closeConfirm()
  },
})

let skipFocusReturn = false
let wantsDelete = false

// Unsichtbarer Trigger deckt die Blase ab (Dokument-Koordinaten, scrollt mit).
const box = ref({ top: 0, left: 0, width: 0, height: 0 })
watch(() => [props.commentId, props.anchor] as const, ([id, el]) => {
  if (id === null || !el) return
  const r = el.getBoundingClientRect()
  box.value = { top: r.top + window.scrollY, left: r.left + window.scrollX, width: r.width, height: r.height }
  confirming.value = false
  wantsDelete = false
  skipFocusReturn = false
}, { flush: 'sync' })

const items = computed<DropdownMenuItem[]>(() =>
  commentActionMenuItems(props.actions).map(i => ({
    label: i.hint ? `${i.label} (${i.hint})` : i.label,
    icon: i.icon,
    color: i.color,
    disabled: i.disabled,
    ui: i.iconClass ? { itemLeadingIcon: i.iconClass } : undefined,
    onSelect: () => {
      if (i.kind === 'delete') {
        wantsDelete = true
        return
      }
      if (i.kind === 'edit') skipFocusReturn = true
      emit('select', i.kind)
    },
  })),
)

function focusAnchor() {
  props.anchor?.focus({ preventScroll: true })
}

function onMenuCloseAutoFocus(e: Event) {
  e.preventDefault()
  if (wantsDelete) {
    wantsDelete = false
    confirming.value = true
    return
  }
  if (skipFocusReturn) {
    skipFocusReturn = false
    return
  }
  focusAnchor()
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
      :content="{ side: 'bottom', align: 'start', onCloseAutoFocus: onMenuCloseAutoFocus }"
    >
      <span
        aria-hidden="true"
        class="absolute pointer-events-none"
        :style="{ top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px` }"
      />
    </UDropdownMenu>
  </Teleport>

  <UModal
    v-model:open="modalOpen"
    title="Kommentar löschen?"
    :close="false"
    :ui="{ content: 'max-w-sm', header: 'sr-only' }"
    @after:leave="focusAnchor"
  >
    <template #body>
      <ThreadsCommentDeleteConfirm
        @cancel="closeConfirm"
        @confirm="emit('delete')"
      />
    </template>
  </UModal>
</template>
