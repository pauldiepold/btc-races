<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'
import { commentActionMenuItems } from '~~/shared/utils/comment-actions'
import type { CommentAction, CommentActionKind } from '~~/shared/utils/comment-actions'
import { sheetTimeLabel } from '~~/shared/utils/comment-stream'

// Aktionen für genau EINEN geöffneten Kommentar (pro Liste höchstens einer).
// Hier als Bottom-Sheet (UDrawer); die Regeln kommen fertig als `actions`
// (buildCommentActions), die Umschaltung auf ein Dropdown (#306) ersetzt nur
// die Darstellung.
const props = defineProps<{
  /** Geöffneter Kommentar; `null` = geschlossen. */
  comment: CommentWithAuthor | null
  own: boolean
  actions: CommentAction[]
  /** Blase des Kommentars: wird sichtbar gehalten und bekommt den Fokus zurück. */
  anchor: HTMLElement | null
}>()

const emit = defineEmits<{
  close: []
  select: [kind: Exclude<CommentActionKind, 'delete'>]
  delete: []
}>()

// Der Kommentar wird beim Öffnen eingefroren: Polling/Refresh darf Kopfzeile
// und Aktionen während des Schließens nicht flackern lassen.
const shown = shallowRef<CommentWithAuthor | null>(null)
const shownActions = shallowRef<CommentAction[]>([])
const open = computed({
  get: () => props.comment !== null,
  set: (v) => {
    if (!v) emit('close')
  },
})
const confirming = ref(false)
const content = useTemplateRef<HTMLElement>('content')
const now = ref(new Date())

watch(() => props.comment?.id, (id) => {
  if (id !== undefined) {
    confirming.value = false
    now.value = new Date()
  }
})
watch([() => props.comment, () => props.actions], ([c, a]) => {
  if (c) {
    shown.value = c
    shownActions.value = a
  }
}, { immediate: true })

const items = computed(() => commentActionMenuItems(shownActions.value))

const header = computed(() => {
  const c = shown.value
  if (!c) return ''
  const who = props.own ? 'Dein Kommentar' : (c.authorName ?? 'Unbekannt')
  const when = sheetTimeLabel(c.createdAt, now.value)
  return `${who} · ${when}`
})

let skipFocusReturn = false

function pick(kind: CommentActionKind) {
  if (kind === 'delete') {
    confirming.value = true
    return
  }
  if (kind === 'edit') skipFocusReturn = true
  emit('select', kind)
}

// ─── Blase nicht verdecken ────────────────────────────────────────────────────
const MARGIN = 12
let spacer: HTMLElement | null = null

function removeSpacer() {
  spacer?.remove()
  spacer = null
}

function sheetHeight(): number {
  const el = content.value?.closest('[data-slot="content"]') as HTMLElement | null
  return el?.getBoundingClientRect().height ?? 0
}

function keepAnchorVisible() {
  const anchor = props.anchor
  const h = sheetHeight()
  if (!anchor || !h) return
  const rect = anchor.getBoundingClientRect()
  const visibleBottom = window.innerHeight - h - MARGIN
  // Nach oben nie weiter, als die Blase selbst noch sichtbar bleibt.
  const delta = Math.min(rect.bottom - visibleBottom, rect.top - MARGIN)
  if (delta <= 0) return

  // Reicht die Seitenhöhe nicht zum Scrollen: Platzhalter ans Seitenende.
  const root = document.documentElement
  const maxScroll = root.scrollHeight - (spacer?.offsetHeight ?? 0) - window.innerHeight
  const missing = Math.max(0, window.scrollY + delta - maxScroll)
  if (missing > 0) {
    if (!spacer) {
      spacer = document.createElement('div')
      spacer.setAttribute('aria-hidden', 'true')
      document.body.appendChild(spacer)
    }
    spacer.style.height = `${Math.ceil(missing)}px`
  }
  window.scrollBy({ top: delta, behavior: 'smooth' })
}

function onAfterEnter() {
  keepAnchorVisible()
}

// Bestätigungsschritt ändert die Sheet-Höhe → erneut prüfen.
watch(confirming, () => nextTick(keepAnchorVisible))

function onAfterLeave() {
  removeSpacer()
  shown.value = null
  confirming.value = false
  if (skipFocusReturn) {
    skipFocusReturn = false
    return
  }
  props.anchor?.focus({ preventScroll: true })
}

onBeforeUnmount(removeSpacer)
</script>

<template>
  <UDrawer
    v-model:open="open"
    :should-scale-background="false"
    no-body-styles
    :handle="true"
    :title="header"
    description="Aktionen für diesen Kommentar"
    @after:enter="onAfterEnter"
    @after:leave="onAfterLeave"
  >
    <template #body>
      <div ref="content">
        <ThreadsCommentDeleteConfirm
          v-if="confirming"
          @cancel="confirming = false"
          @confirm="emit('delete')"
        />

        <ul
          v-else
          class="flex flex-col pb-2"
        >
          <li
            v-for="item in items"
            :key="item.kind"
          >
            <UButton
              :icon="item.icon"
              color="neutral"
              variant="ghost"
              size="lg"
              block
              class="justify-start"
              :class="item.color === 'error' ? 'text-error' : ''"
              :ui="{ leadingIcon: item.color === 'error' ? 'text-error' : (item.iconClass ?? '') }"
              :disabled="item.disabled"
              @click="pick(item.kind)"
            >
              <span class="flex-1 text-left">{{ item.label }}</span>
              <span
                v-if="item.hint"
                class="text-xs text-muted"
              >
                {{ item.hint }}
              </span>
            </UButton>
          </li>
        </ul>
      </div>
    </template>
  </UDrawer>
</template>
