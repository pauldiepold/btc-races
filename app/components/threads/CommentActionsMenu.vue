<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { CommentAction, CommentSelectKind } from '~~/shared/utils/comment-actions'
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
  select: [kind: CommentSelectKind, commentId: number]
  delete: [commentId: number]
}>()

const { confirming, skipNextFocusReturn, reset, returnFocus } = useCommentActionFlow(() => props.anchor)

// Id beim Öffnen einfrieren: Das Menü meldet `close`, bevor die Lösch-Bestätigung
// aufgeht — Auswahl und Bestätigung dürfen danach nicht mehr an `commentId` hängen.
const shownId = ref<number | null>(null)

const menuOpen = computed({
  get: () => props.commentId !== null && !confirming.value,
  set: (v) => {
    if (!v) emit('close')
  },
})
const modalOpen = computed({
  get: () => confirming.value && shownId.value !== null,
  set: (v) => {
    if (!v) closeConfirm()
  },
})

let wantsDelete = false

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
  wantsDelete = false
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
      if (shownId.value === null) return
      if (i.kind === 'edit') skipNextFocusReturn()
      emit('select', i.kind, shownId.value)
    },
  })),
)

function onMenuCloseAutoFocus(e: Event) {
  e.preventDefault()
  if (wantsDelete) {
    wantsDelete = false
    confirming.value = true
    return
  }
  returnFocus()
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
