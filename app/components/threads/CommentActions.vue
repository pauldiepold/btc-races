<script setup lang="ts">
import type { CommentWithAuthor } from '~~/shared/types/threads'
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

const ENTRIES: Record<CommentActionKind, { label: string, icon: string }> = {
  pin: { label: 'Anheften', icon: 'i-ph-push-pin' },
  unpin: { label: 'Lösen', icon: 'i-ph-push-pin-slash' },
  edit: { label: 'Bearbeiten', icon: 'i-ph-pencil-simple' },
  copy: { label: 'Text kopieren', icon: 'i-ph-copy' },
  delete: { label: 'Löschen', icon: 'i-ph-trash' },
}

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
        <div
          v-if="confirming"
          class="space-y-4 pb-2"
        >
          <div class="space-y-1">
            <p class="font-semibold text-highlighted">
              Kommentar löschen?
            </p>
            <p class="text-sm text-muted">
              Im Verlauf steht danach „Kommentar gelöscht“.
            </p>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <UButton
              label="Abbrechen"
              color="neutral"
              variant="outline"
              size="lg"
              block
              @click="confirming = false"
            />
            <UButton
              label="Löschen"
              color="error"
              variant="solid"
              size="lg"
              block
              @click="emit('delete')"
            />
          </div>
        </div>

        <ul
          v-else
          class="flex flex-col pb-2"
        >
          <li
            v-for="action in shownActions"
            :key="action.kind"
          >
            <UButton
              :icon="ENTRIES[action.kind].icon"
              color="neutral"
              variant="ghost"
              size="lg"
              block
              class="justify-start"
              :class="action.kind === 'delete' ? 'text-error' : ''"
              :ui="{ leadingIcon: action.kind === 'pin' || action.kind === 'unpin' ? 'text-primary' : action.kind === 'delete' ? 'text-error' : '' }"
              :disabled="!!action.disabledHint"
              @click="pick(action.kind)"
            >
              <span class="flex-1 text-left">{{ ENTRIES[action.kind].label }}</span>
              <span
                v-if="action.disabledHint"
                class="text-xs text-muted"
              >
                {{ action.disabledHint }}
              </span>
            </UButton>
          </li>
        </ul>
      </div>
    </template>
  </UDrawer>
</template>
